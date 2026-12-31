// @vitest-environment node

import { ALL_FORMATS, BufferSource, Input, PacketCursor } from 'mediabunny';
import { describe, expect, it } from 'vitest';

import { concatenate } from '../helpers/byteArrays';
import {
    createASCIIElement,
    createElement,
    createUnsignedIntegerElement
} from '../helpers/matroskaElements';

const AUDIO_TRACK_TYPE = 2;
const FRAME_MILLISECONDS = 32;

// Track number 1, relative timestamp, keyframe flag, one byte of data
function createBlock(milliseconds: number): Uint8Array {
    return createElement(0xA3, new Uint8Array([ 0x81, 0, milliseconds, 0x80, 0 ]));
}

function createCluster(milliseconds: number): Uint8Array {
    return createElement(0x1F43_B675, concatenate([
        createUnsignedIntegerElement(0xE7, milliseconds),
        createBlock(0),
        createBlock(FRAME_MILLISECONDS)
    ]));
}

describe('Matroska audio packet durations', () => {
    it('gives a cluster\'s last packet a duration when the track has no DefaultDuration', async () => {
        const track = createElement(0xAE, concatenate([
            createUnsignedIntegerElement(0xD7, 1),
            createUnsignedIntegerElement(0x83, AUDIO_TRACK_TYPE),
            createASCIIElement(0x86, 'A_EAC3')
        ]));
        const file = concatenate([
            createElement(0x1A45_DFA3, createASCIIElement(0x4282, 'matroska')),
            createElement(0x1853_8067, concatenate([
                createElement(0x1654_AE6B, track),
                createCluster(0),
                createCluster(2 * FRAME_MILLISECONDS)
            ]))
        ]);
        using input = new Input({ source: new BufferSource(file), formats: ALL_FORMATS });
        const [ audioTrack ] = await input.getAudioTracks();
        const durations: number[] = [];
        const cursor = new PacketCursor(audioTrack!);
        for (let packet = await cursor.seekToFirst(); packet; packet = await cursor.next()) {
            durations.push(packet.duration);
        }

        expect(durations).toEqual([ 0.032, 0.032, 0.032, 0.032 ]);
    });
});
