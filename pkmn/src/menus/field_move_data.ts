import type { FieldMoveData } from '../rom/extractors/field_moves';

let data: FieldMoveData | null = null;

export async function loadFieldMoveData(): Promise<void> {
  const response = await fetch('field_moves.json');
  if (!response.ok) throw new Error(`field moves: HTTP ${response.status}`);
  data = await response.json() as FieldMoveData;
}

export function getFieldMoveData(): FieldMoveData {
  if (!data) throw new Error('field move data has not been loaded');
  return data;
}
