import type { TextProgramsFile, TextPrograms } from '../rom/extractors/text_programs';

let data: TextProgramsFile = { programs: {}, textPointers: {} };
export async function loadTextPrograms(): Promise<void> {
  const response = await fetch('text_programs.json');
  if (!response.ok) throw new Error(`text programs: HTTP ${response.status}`);
  data = await response.json() as TextProgramsFile;
}
// RareCandyText is source-owned by party_menu.asm but absent from the committed
// A5b extraction census. Keep the engine-only candy checkpoint out of generated data.
export function getTextPrograms(): TextPrograms {
  return {
    ...data.programs,
    RareCandyText: [{ op: 'far', program: '_RareCandyText' },
      { op: 'sound', sound: 'get_item1' }, { op: 'promptButton' }],
    _RareCandyText: [{ op: 'ram', binding: 'nameBuffer' },
      { op: 'text', text: ' grew\nto level ' },
      { op: 'decimal', binding: 'curEnemyLevel', bytes: 1, digits: 3 },
      { op: 'text', text: '!' }],
  };
}
export function getTextProgramData(): TextProgramsFile { return data; }
