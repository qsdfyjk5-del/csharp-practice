/**
 * Нормализует вывод программы для сравнения:
 * - приводит переводы строк (\r\n, \r) к \n
 * - убирает лишние пробелы/табы в конце каждой строки
 * - убирает лишние пробелы и пустые переводы строк в конце всего вывода
 */
export function normalizeOutput(text = '') {
  return String(text ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .trimEnd();
}

/**
 * Сравнивает фактический вывод консоли с ожидаемым.
 */
export function compareOutputs(actualStdout, expectedOutput) {
  return normalizeOutput(actualStdout) === normalizeOutput(expectedOutput);
}
