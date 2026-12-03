import { loader } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';
import editorWorker from 'monaco-editor/editor/editor.worker.js?worker';

let isInitialized = false;

export const CSHARP_THEME_NAME = 'csharp-vscode-dark';

const CSHARP_KEYWORDS = [
  'using',
  'namespace',
  'class',
  'struct',
  'interface',
  'enum',
  'record',
  'public',
  'private',
  'protected',
  'internal',
  'static',
  'void',
  'return',
  'new',
  'var',
  'const',
  'readonly',
  'null',
  'true',
  'false',
  'this',
  'base',
  'else',
  'break',
  'continue',
  'case',
  'default',
  'throw',
  'finally',
  'out',
  'ref',
  'in',
  'params',
  'async',
  'await',
  'virtual',
  'override',
  'abstract',
  'sealed',
  'is',
  'as',
  'typeof',
  'nameof',
  'sizeof',
];

const CSHARP_TYPES = [
  { label: 'int', detail: 'System.Int32 — целое 32-битное число' },
  { label: 'long', detail: 'System.Int64 — целое 64-битное число' },
  { label: 'double', detail: 'System.Double — число с плавающей точкой' },
  { label: 'float', detail: 'System.Single — число с плавающей точкой' },
  { label: 'decimal', detail: 'System.Decimal — точное десятичное число' },
  { label: 'bool', detail: 'System.Boolean — логический тип (true / false)' },
  { label: 'char', detail: 'System.Char — символ Unicode' },
  { label: 'string', detail: 'System.String — строка символов' },
  { label: 'byte', detail: 'System.Byte — беззнаковый байт (0..255)' },
  { label: 'short', detail: 'System.Int16 — короткое целое число' },
  { label: 'object', detail: 'System.Object — базовый тип' },
  { label: 'Console', detail: 'System.Console — ввод/вывод консоли' },
  { label: 'Math', detail: 'System.Math — математические функции' },
  { label: 'Array', detail: 'System.Array — утилиты для массивов' },
  { label: 'Convert', detail: 'System.Convert — преобразование типов' },
  { label: 'StringBuilder', detail: 'System.Text.StringBuilder' },
  { label: 'Random', detail: 'System.Random — генератор случайных чисел' },
  { label: 'DateTime', detail: 'System.DateTime — дата и время' },
  { label: 'Enumerable', detail: 'System.Linq.Enumerable — LINQ-методы' },
];

const CSHARP_SNIPPETS = [
  {
    label: 'Console.WriteLine',
    insertText: 'Console.WriteLine(${1:value});',
    detail: 'Вывести строку в консоль с переносом',
    documentation: 'Записывает указанное значение в стандартный поток вывода с переводом строки.',
  },
  {
    label: 'cw',
    insertText: 'Console.WriteLine(${1:value});',
    detail: 'Сниппет → Console.WriteLine(...)',
    documentation: 'Быстрая вставка Console.WriteLine(...).',
  },
  {
    label: 'Console.Write',
    insertText: 'Console.Write(${1:value});',
    detail: 'Вывести текст в консоль без переноса',
    documentation: 'Записывает указанное значение в консоль без перевода строки.',
  },
  {
    label: 'Console.ReadLine',
    insertText: 'Console.ReadLine()',
    detail: 'Прочитать строку из консоли',
    documentation: 'Считывает следующую строку символов из стандартного ввода.',
  },
  {
    label: 'for',
    insertText: 'for (int ${1:i} = 0; ${1:i} < ${2:length}; ${1:i}++)\n{\n    ${0}\n}',
    detail: 'Цикл for',
    documentation: 'Классический цикл со счётчиком.',
  },
  {
    label: 'foreach',
    insertText: 'foreach (var ${1:item} in ${2:collection})\n{\n    ${0}\n}',
    detail: 'Цикл foreach',
    documentation: 'Перебор элементов коллекции или массива.',
  },
  {
    label: 'if',
    insertText: 'if (${1:condition})\n{\n    ${0}\n}',
    detail: 'Условный оператор if',
    documentation: 'Выполняет блок кода при истинности условия.',
  },
  {
    label: 'ifelse',
    insertText: 'if (${1:condition})\n{\n    ${2}\n}\nelse\n{\n    ${0}\n}',
    detail: 'Условный оператор if ... else',
    documentation: 'Ветвление if / else.',
  },
  {
    label: 'while',
    insertText: 'while (${1:condition})\n{\n    ${0}\n}',
    detail: 'Цикл while',
    documentation: 'Выполняется, пока условие истинно.',
  },
  {
    label: 'do',
    insertText: 'do\n{\n    ${0}\n} while (${1:condition});',
    detail: 'Цикл do ... while',
    documentation: 'Выполняет тело цикла минимум один раз.',
  },
  {
    label: 'switch',
    insertText: 'switch (${1:value})\n{\n    case ${2:1}:\n        ${0}\n        break;\n    default:\n        break;\n}',
    detail: 'Оператор switch',
    documentation: 'Множественный выбор по значению.',
  },
  {
    label: 'try',
    insertText: 'try\n{\n    ${1}\n}\ncatch (Exception ${2:ex})\n{\n    Console.WriteLine(${2:ex}.Message);\n}',
    detail: 'Блок try ... catch',
    documentation: 'Обработка исключений.',
  },
  {
    label: 'List<>',
    insertText: 'List<${1:int}> ${2:list} = new List<${1:int}>();',
    detail: 'System.Collections.Generic.List<T>',
    documentation: 'Динамический список элементов заданного типа (требует using System.Collections.Generic;).',
  },
  {
    label: 'Dictionary<,>',
    insertText: 'Dictionary<${1:string}, ${2:int}> ${3:dict} = new Dictionary<${1:string}, ${2:int}>();',
    detail: 'System.Collections.Generic.Dictionary<TKey, TValue>',
    documentation: 'Словарь пар ключ-значение (требует using System.Collections.Generic;).',
  },
  {
    label: 'HashSet<>',
    insertText: 'HashSet<${1:int}> ${2:set} = new HashSet<${1:int}>();',
    detail: 'System.Collections.Generic.HashSet<T>',
    documentation: 'Множество уникальных элементов.',
  },
  {
    label: 'using System.Collections.Generic',
    insertText: 'using System.Collections.Generic;',
    detail: 'Подключить коллекции (List, Dictionary, HashSet)',
  },
  {
    label: 'using System.Linq',
    insertText: 'using System.Linq;',
    detail: 'Подключить LINQ-методы (Select, Where, Sum, Reverse)',
  },
  {
    label: 'using System.Text',
    insertText: 'using System.Text;',
    detail: 'Подключить StringBuilder и кодировки',
  },
  {
    label: 'Main',
    insertText: 'static void Main()\n{\n    ${0}\n}',
    detail: 'Точка входа программы Main()',
  },
];

const DOT_MEMBERS = {
  Console: [
    { label: 'WriteLine', insertText: 'WriteLine(${1:value})', detail: 'void WriteLine(object value)' },
    { label: 'Write', insertText: 'Write(${1:value})', detail: 'void Write(object value)' },
    { label: 'ReadLine', insertText: 'ReadLine()', detail: 'string ReadLine()' },
    { label: 'Read', insertText: 'Read()', detail: 'int Read()' },
  ],
  Math: [
    { label: 'Abs', insertText: 'Abs(${1:x})', detail: 'Модуль числа' },
    { label: 'Max', insertText: 'Max(${1:a}, ${2:b})', detail: 'Максимум из двух чисел' },
    { label: 'Min', insertText: 'Min(${1:a}, ${2:b})', detail: 'Минимум из двух чисел' },
    { label: 'Pow', insertText: 'Pow(${1:x}, ${2:y})', detail: 'Возведение в степень' },
    { label: 'Sqrt', insertText: 'Sqrt(${1:x})', detail: 'Квадратный корень' },
    { label: 'Round', insertText: 'Round(${1:x})', detail: 'Округление числа' },
    { label: 'Floor', insertText: 'Floor(${1:x})', detail: 'Округление вниз' },
    { label: 'Ceiling', insertText: 'Ceiling(${1:x})', detail: 'Округление вверх' },
  ],
  Array: [
    { label: 'Reverse', insertText: 'Reverse(${1:array})', detail: 'Развернуть массив на месте' },
    { label: 'Sort', insertText: 'Sort(${1:array})', detail: 'Отсортировать массив' },
    { label: 'IndexOf', insertText: 'IndexOf(${1:array}, ${2:value})', detail: 'Найти индекс элемента' },
    { label: 'Clear', insertText: 'Clear(${1:array})', detail: 'Очистить массив' },
  ],
  string: [
    { label: 'Join', insertText: 'Join(${1:", "}, ${2:values})', detail: 'Объединить элементы в строку' },
    { label: 'IsNullOrEmpty', insertText: 'IsNullOrEmpty(${1:str})', detail: 'Проверить строку на null или пустоту' },
    { label: 'IsNullOrWhiteSpace', insertText: 'IsNullOrWhiteSpace(${1:str})', detail: 'Проверить на пустоту или пробелы' },
    { label: 'Concat', insertText: 'Concat(${1:values})', detail: 'Соединить строки' },
  ],
  int: [
    { label: 'Parse', insertText: 'Parse(${1:str})', detail: 'Преобразовать строку в int' },
    { label: 'TryParse', insertText: 'TryParse(${1:str}, out int ${2:result})', detail: 'Безопасный парсинг строки в int' },
    { label: 'MaxValue', insertText: 'MaxValue', detail: '2147483647' },
    { label: 'MinValue', insertText: 'MinValue', detail: '-2147483648' },
  ],
  double: [
    { label: 'Parse', insertText: 'Parse(${1:str})', detail: 'Преобразовать строку в double' },
    { label: 'TryParse', insertText: 'TryParse(${1:str}, out double ${2:result})', detail: 'Безопасный парсинг в double' },
  ],
};

const GENERAL_DOT_MEMBERS = [
  { label: 'Length', insertText: 'Length', detail: 'int — длина строки или массива', kind: 'Property' },
  { label: 'Count', insertText: 'Count', detail: 'int — количество элементов коллекции', kind: 'Property' },
  { label: 'Add', insertText: 'Add(${1:item})', detail: 'Добавить элемент в коллекцию', kind: 'Method' },
  { label: 'Remove', insertText: 'Remove(${1:item})', detail: 'Удалить элемент из коллекции', kind: 'Method' },
  { label: 'Contains', insertText: 'Contains(${1:value})', detail: 'Проверить наличие элемента/подстроки', kind: 'Method' },
  { label: 'ToCharArray', insertText: 'ToCharArray()', detail: 'char[] — массив символов строки', kind: 'Method' },
  { label: 'ToArray', insertText: 'ToArray()', detail: 'Преобразовать коллекцию в массив', kind: 'Method' },
  { label: 'ToList', insertText: 'ToList()', detail: 'Преобразовать в List<T> (LINQ)', kind: 'Method' },
  { label: 'ToLower', insertText: 'ToLower()', detail: 'Привести строку к нижнему регистру', kind: 'Method' },
  { label: 'ToUpper', insertText: 'ToUpper()', detail: 'Привести строку к верхнему регистру', kind: 'Method' },
  { label: 'Trim', insertText: 'Trim()', detail: 'Убрать пробелы по краям строки', kind: 'Method' },
  { label: 'Split', insertText: "Split(${1:' '})", detail: 'Разделить строку на массив', kind: 'Method' },
  { label: 'Substring', insertText: 'Substring(${1:startIndex}, ${2:length})', detail: 'Получить подстроку', kind: 'Method' },
  { label: 'Replace', insertText: 'Replace(${1:oldValue}, ${2:newValue})', detail: 'Заменить подстроку', kind: 'Method' },
  { label: 'ToString', insertText: 'ToString()', detail: 'Строковое представление', kind: 'Method' },
  { label: 'Reverse', insertText: 'Reverse()', detail: 'Обратный порядок элементов', kind: 'Method' },
  { label: 'Sort', insertText: 'Sort()', detail: 'Отсортировать список', kind: 'Method' },
  { label: 'Select', insertText: 'Select(${1:x} => ${2:x})', detail: 'LINQ проекция', kind: 'Method' },
  { label: 'Where', insertText: 'Where(${1:x} => ${2:condition})', detail: 'LINQ фильтрация', kind: 'Method' },
  { label: 'Sum', insertText: 'Sum()', detail: 'LINQ сумма элементов', kind: 'Method' },
  { label: 'Append', insertText: 'Append(${1:value})', detail: 'StringBuilder.Append', kind: 'Method' },
  { label: 'AppendLine', insertText: 'AppendLine(${1:value})', detail: 'StringBuilder.AppendLine', kind: 'Method' },
];

export function initCSharpMonaco() {
  if (isInitialized) return;
  isInitialized = true;

  // Локальный worker для Monaco Editor (работает без CDN)
  if (typeof self !== 'undefined' && !self.MonacoEnvironment) {
    self.MonacoEnvironment = {
      getWorker() {
        return new editorWorker();
      },
    };
  }

  loader.config({ monaco });

  // Тёмная тема VS Code Dark+, гармонирующая с панелями приложения
  monaco.editor.defineTheme(CSHARP_THEME_NAME, {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '6A9955', fontStyle: 'italic' },
      { token: 'keyword', foreground: '569CD6' },
      { token: 'type', foreground: '4EC9B0' },
      { token: 'string', foreground: 'CE9178' },
      { token: 'number', foreground: 'B5CEA8' },
      { token: 'delimiter', foreground: 'CBD5E1' },
      { token: 'identifier', foreground: 'DCE6F2' },
    ],
    colors: {
      'editor.background': '#11151d',
      'editor.foreground': '#e6edf3',
      'editor.lineHighlightBackground': '#19202e',
      'editor.lineHighlightBorder': '#19202e',
      'editorLineNumber.foreground': '#4f5d75',
      'editorLineNumber.activeForeground': '#9fb0c7',
      'editorCursor.foreground': '#38bdf8',
      'editor.selectionBackground': '#1e4268',
      'editor.inactiveSelectionBackground': '#192f47',
      'editorIndentGuide.background1': '#1f2736',
      'editorIndentGuide.activeBackground1': '#36435b',
      'editorSuggestWidget.background': '#171c26',
      'editorSuggestWidget.border': '#293347',
      'editorSuggestWidget.foreground': '#e6edf3',
      'editorSuggestWidget.selectedBackground': '#1e3550',
      'editorSuggestWidget.highlightForeground': '#38bdf8',
      'editorWidget.background': '#171c26',
      'editorWidget.border': '#293347',
      'scrollbarSlider.background': '#2d374877',
      'scrollbarSlider.hoverBackground': '#3e4c63aa',
      'scrollbarSlider.activeBackground': '#4b5c78cc',
    },
  });

  // Регистрация провайдера автодополнения для C#
  monaco.languages.registerCompletionItemProvider('csharp', {
    triggerCharacters: ['.'],
    provideCompletionItems(model, position) {
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };

      const textUntilPosition = model.getValueInRange({
        startLineNumber: position.lineNumber,
        startColumn: 1,
        endLineNumber: position.lineNumber,
        endColumn: position.column,
      });

      const dotMatch = textUntilPosition.match(/([A-Za-z_][A-Za-z0-9_]*)\.\w*$/);
      if (dotMatch) {
        const target = dotMatch[1];
        const specific = DOT_MEMBERS[target];
        const list = specific || GENERAL_DOT_MEMBERS;

        return {
          suggestions: list.map((item) => ({
            label: item.label,
            kind:
              item.kind === 'Property'
                ? monaco.languages.CompletionItemKind.Property
                : monaco.languages.CompletionItemKind.Method,
            insertText: item.insertText,
            insertTextRules:
              monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            detail: item.detail,
            range,
          })),
        };
      }

      const suggestions = [
        ...CSHARP_SNIPPETS.map((snippet, idx) => ({
          label: snippet.label,
          kind: monaco.languages.CompletionItemKind.Snippet,
          insertText: snippet.insertText,
          insertTextRules:
            monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          detail: snippet.detail,
          documentation: snippet.documentation,
          sortText: `0_${String(idx).padStart(2, '0')}`,
          range,
        })),
        ...CSHARP_TYPES.map((typeItem, idx) => ({
          label: typeItem.label,
          kind: monaco.languages.CompletionItemKind.Class,
          insertText: typeItem.label,
          detail: typeItem.detail,
          sortText: `1_${String(idx).padStart(2, '0')}`,
          range,
        })),
        ...CSHARP_KEYWORDS.map((kw, idx) => ({
          label: kw,
          kind: monaco.languages.CompletionItemKind.Keyword,
          insertText: kw,
          detail: 'Ключевое слово C#',
          sortText: `2_${String(idx).padStart(2, '0')}`,
          range,
        })),
      ];

      return { suggestions };
    },
  });
}
