import { describe as describeBase, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { getMapPalette } from '../../renderer/palettes';
import { canUseEscapeRope } from '../../overworld/escape_rope';
import { BinaryReader } from '../binary_reader';
import { extractEmotes } from '../extractors/graphics';
import { extractPikachuMovement } from '../extractors/pikachu_movement';
import { extractTextPrograms } from '../extractors/text_programs';
import { installNodeImageData } from '../node_image_data';
import { EXTRACTABLE_MAPS } from '../extractors/maps';
import { HEART_EMOTE, MAP_TEXT_PTRS, PIKACHU_MOVEMENT_PROGRAMS, symToOffset } from '../rom_offsets';

const GAME = resolve(__dirname, '../../..');
const ROM_PATH = process.env.ROM_PATH;
const describeRom = describeBase.skipIf(!ROM_PATH);
const rom = ROM_PATH ? (() => {
  const buffer = readFileSync(resolve(GAME, ROM_PATH));
  return new BinaryReader(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
})() : null;

describeBase('C1 checkpoint-05 Fan Club extracted map', () => {
  const map = JSON.parse(readFileSync(resolve(GAME, 'data/maps/PokemonFanClub.json'), 'utf8'));
  const city = JSON.parse(readFileSync(resolve(GAME, 'data/maps/VermilionCity.json'), 'utf8'));

  it('maps $5A to the 4x4 INTERIOR and resolves both LAST_MAP exits to Vermilion warp 2', () => {
    expect(EXTRACTABLE_MAPS.PokemonFanClub).toBe(0x5a);
    expect([map.width, map.height, map.tileset]).toEqual([4, 4, 'INTERIOR']);
    expect(map.warps.map((warp: { x: number; y: number; destMap: string; destWarpId: number }) =>
      [warp.x, warp.y, warp.destMap, warp.destWarpId])).toEqual([
      [2, 7, 'VermilionCity', 1], [3, 7, 'VermilionCity', 1],
    ]);
    expect(city.warps[1]).toMatchObject({ x: 9, y: 13, destMap: 'PokemonFanClub' });
  });

  it('keeps the six object events in source order with their sprite, position and facing', () => {
    expect(map.npcs.map((npc: { id: string; sprite: string; x: number; y: number; direction?: string; objectId: number }) =>
      [npc.id, npc.sprite, npc.x, npc.y, npc.direction, npc.objectId])).toEqual([
      ['clefairy_fan', 'fisher', 6, 3, 'left', 1], ['seel_fan', 'girl', 1, 3, 'right', 2],
      ['clefairy', 'clefairy', 6, 4, 'left', 3], ['seel', 'seel', 1, 4, 'right', 4],
      ['chairman', 'gentleman', 3, 1, 'down', 5], ['receptionist', 'link_receptionist', 5, 1, 'down', 6],
    ]);
    expect(map.signs).toEqual([]);
    expect(map.hiddenEvents).toEqual([
      { x: 1, y: 0, scriptId: 'FAN_CLUB_PICTURE_1' },
      { x: 6, y: 0, scriptId: 'FAN_CLUB_PICTURE_2' },
    ]);
  });

  it('uses the Vermilion palette and remains excluded from Escape Rope', () => {
    expect(getMapPalette('PokemonFanClub')).toBe('VERMILION');
    expect(canUseEscapeRope({ mapName: 'PokemonFanClub', tileset: 'INTERIOR' })).toBe(false);
  });

  it('exports and mirrors the 16x16 heart emote used by Love2', () => {
    const image = PNG.sync.read(readFileSync(resolve(GAME, 'static/gfx/emotes/heart.png')));
    expect([image.width, image.height]).toEqual([16, 16]);
    expect(HEART_EMOTE).toBe(symToOffset(0x10, 0x52e5));
  });
});

describeRom('C1 checkpoint-05 Fan Club ROM pointers and movement', () => {
  it('checks all six text pointers and the opcode at each pointed-to handler', () => {
    const table = MAP_TEXT_PTRS.PokemonFanClub;
    expect(table).toEqual({ offset: symToOffset(0x16, 0x5a93), bank: 0x16, count: 6 });
    const addresses = Array.from({ length: 6 }, (_, i) => rom!.readWord(table.offset + i * 2));
    expect(addresses).toEqual([0x5a9f, 0x5ad7, 0x5b0f, 0x5b26, 0x5b3d, 0x5c33]);
    expect(addresses.map(address => rom!.readByte(symToOffset(table.bank, address))))
      .toEqual([0x08, 0x08, 0x08, 0x08, 0x08, 0x17]);
  });

  it('extracts the seven-byte Pikachu run at 16:5A8C, including its $26 delay and right/right/right/up', () => {
    const id = 'pokemonFanClubPikachuRunsToClefairy';
    const bytes = [0x00, 0x26, 0x20, 0x20, 0x20, 0x1e, 0x3f];
    expect(PIKACHU_MOVEMENT_PROGRAMS[id]).toEqual({ offset: symToOffset(0x16, 0x5a8c), length: 7 });
    expect([...rom!.readBytes(PIKACHU_MOVEMENT_PROGRAMS[id].offset, 7)]).toEqual(bytes);
    expect(extractPikachuMovement(rom!).programs[id]).toEqual(bytes);
  });

  it('decodes HeartEmote from 10:52E5 to the committed asset', () => {
    installNodeImageData();
    const extracted = extractEmotes(rom!)['/gfx/emotes/heart.png'];
    const png = PNG.sync.read(readFileSync(resolve(GAME, 'static/gfx/emotes/heart.png')));
    expect([extracted.width, extracted.height]).toEqual([16, 16]);
    expect([...extracted.data]).toEqual([...png.data]);
  });

  it('keeps the chairman sound inside the received voucher text program', () => {
    const data = extractTextPrograms(rom!);
    expect(data.programs['PokemonFanClubChairmanText.BikeVoucherText'].map(op => op.op === 'far'
      ? [op.op, op.program] : op.op === 'sound' ? [op.op, op.sound] : [op.op]))
      .toEqual([
        ['far', '_PokemonFanClubReceivedBikeVoucherText'], ['sound', 'get_key_item'],
        ['far', '_PokemonFanClubExplainBikeVoucherText'],
      ]);
  });

  it('reads both hidden picture text routines from their source-backed labels', () => {
    const data = extractTextPrograms(rom!);
    expect(data.programs.FanClubPicture1Text).toEqual([{ op: 'far', program: '_FanClubPicture1Text' }]);
    expect(data.programs.FanClubPicture2Text).toEqual([{ op: 'far', program: '_FanClubPicture2Text' }]);
    expect(data.programs._FanClubPicture1Text).toBeDefined();
    expect(data.programs._FanClubPicture2Text).toBeDefined();
  });
});
