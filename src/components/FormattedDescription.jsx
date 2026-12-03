import { Fragment } from 'react';

function renderInline(text) {
  // Поддержка `inline code` и **bold**
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-[#1e2636] px-1.5 py-0.5 font-mono text-[13px] text-sky-300 border border-[#2c374d]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-100">
          {token.slice(2, -2)}
        </strong>
      );
    }
    return <Fragment key={idx}>{token}</Fragment>;
  });
}

export default function FormattedDescription({ text }) {
  if (!text) return null;

  // Разбиваем на fenced-блоки кода и обычный текст
  const segments = text.replace(/\r\n/g, '\n').split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-3 text-[14.5px] leading-relaxed text-slate-300">
      {segments.map((segment, segIdx) => {
        if (segment.startsWith('```') && segment.endsWith('```')) {
          const inner = segment.slice(3, -3).replace(/^[a-zA-Z0-9#+-]*\n/, '');
          return (
            <pre
              key={segIdx}
              className="overflow-x-auto rounded-lg border border-[#252e40] bg-[#0e1219] p-3.5 font-mono text-[13px] leading-5 text-slate-200"
            >
              <code>{inner.trimEnd()}</code>
            </pre>
          );
        }

        const blocks = segment.trim().split(/\n{2,}/);
        return blocks
          .filter((b) => b.trim().length > 0)
          .map((block, blockIdx) => {
            const lines = block.split('\n');
            const groups = [];

            for (const line of lines) {
              const type = /^\s*[-*•]\s+/.test(line)
                ? 'ul'
                : /^\s*\d+\.\s+/.test(line)
                  ? 'ol'
                  : 'p';
              const last = groups[groups.length - 1];
              if (last && last.type === type) {
                last.lines.push(line);
              } else {
                groups.push({ type, lines: [line] });
              }
            }

            return (
              <div key={`${segIdx}-${blockIdx}`} className="space-y-2">
                {groups.map((group, gIdx) => {
                  if (group.type === 'ul') {
                    return (
                      <ul
                        key={gIdx}
                        className="list-disc space-y-1.5 pl-5 text-slate-300 marker:text-sky-400/70"
                      >
                        {group.lines.map((line, i) => (
                          <li key={i}>
                            {renderInline(line.replace(/^\s*[-*•]\s+/, ''))}
                          </li>
                        ))}
                      </ul>
                    );
                  }

                  if (group.type === 'ol') {
                    return (
                      <ol
                        key={gIdx}
                        className="list-decimal space-y-1.5 pl-5 text-slate-300 marker:text-sky-400/80"
                      >
                        {group.lines.map((line, i) => (
                          <li key={i}>
                            {renderInline(line.replace(/^\s*\d+\.\s+/, ''))}
                          </li>
                        ))}
                      </ol>
                    );
                  }

                  return (
                    <p key={gIdx} className="whitespace-pre-line">
                      {group.lines.map((line, i) => (
                        <Fragment key={i}>
                          {renderInline(line)}
                          {i < group.lines.length - 1 ? <br /> : null}
                        </Fragment>
                      ))}
                    </p>
                  );
                })}
              </div>
            );
          });
      })}
    </div>
  );
}
