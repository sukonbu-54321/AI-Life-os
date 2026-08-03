export interface HealthValidationPayload {
  excellent: boolean;
  good: boolean;
  bad: boolean;
  note: string | null;
  sleep_hours: number | null | undefined;
}

export function validateHealthInput(data: HealthValidationPayload): { valid: boolean; error?: string } {
  const iconCount = (data.excellent ? 1 : 0) + (data.good ? 1 : 0) + (data.bad ? 1 : 0);
  const hasNote = !!(data.note && data.note.trim());
  const totalInputs = iconCount + (hasNote ? 1 : 0);

  if (totalInputs !== 1) {
    return { 
      valid: false, 
      error: '健康状態アイコン（😊/😐/😨）または自由記述（メモ）のうち、必ず1つだけを入力してください。' 
    };
  }

  if (data.sleep_hours === null || data.sleep_hours === undefined || isNaN(data.sleep_hours)) {
    return { 
      valid: false, 
      error: '睡眠時間は入力必須です。' 
    };
  }

  return { valid: true };
}
