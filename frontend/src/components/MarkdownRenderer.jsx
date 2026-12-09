import { useState } from "react";
import { slugify } from "../utils/markdown";

function isSafeUrl(url) {
    return /^(https?:\/\/|\/)/i.test(url.trim());
}

function renderInline(text, keyPrefix = "inline") {
    const tokens = [];
    const pattern =
        /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
    let lastIndex = 0;
    let match;
    let idx = 0;

    while ((match = pattern.exec(text)) !== null) {
        if (match.index > lastIndex) {
            tokens.push(text.slice(lastIndex, match.index));
        }
        const token = match[0];
        const key = `${keyPrefix}-${idx++}`;

        if (token.startsWith("**") && token.endsWith("**")) {
            tokens.push(<strong key={key}>{token.slice(2, -2)}</strong>);
        } else if (token.startsWith("*") && token.endsWith("*")) {
            tokens.push(<em key={key}>{token.slice(1, -1)}</em>);
        } else if (token.startsWith("`") && token.endsWith("`")) {
            tokens.push(
                <code className="md-inline-code" key={key}>
                    {token.slice(1, -1)}
                </code>
            );
        } else if (token.startsWith("[")) {
            const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
            if (linkMatch && isSafeUrl(linkMatch[2])) {
                tokens.push(
                    <a
                        key={key}
                        href={linkMatch[2]}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="md-link"
                    >
                        {linkMatch[1]}
                    </a>
                );
            } else {
                tokens.push(token);
            }
        }
        lastIndex = pattern.lastIndex;
    }

    if (lastIndex < text.length) {
        tokens.push(text.slice(lastIndex));
    }

    return tokens;
}

function CodeBlock({ language, code }) {
    const [copied, setCopied] = useState(false);

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        } catch {
            // Clipboard may be unavailable in non-HTTPS contexts
        }
    };

    return (
        <div className="md-code-block">
            <div className="md-code-header">
                <span>{language || "code"}</span>
                <button
                    type="button"
                    className="md-copy-btn"
                    onClick={handleCopy}
                >
                    {copied ? "Copied!" : "Copy"}
                </button>
            </div>
            <pre>
                <code>{code}</code>
            </pre>
        </div>
    );
}

function MarkdownRenderer({ content = "" }) {
    const lines = content.split(/\r?\n/);
    const elements = [];
    let i = 0;

    while (i < lines.length) {
        const line = lines[i];

        if (line.trim().startsWith("```")) {
            const language = line.trim().slice(3).trim();
            const codeLines = [];
            i += 1;
            while (i < lines.length && !lines[i].trim().startsWith("```")) {
                codeLines.push(lines[i]);
                i += 1;
            }
            elements.push(
                <CodeBlock
                    key={`code-${i}`}
                    language={language}
                    code={codeLines.join("\n")}
                />
            );
            i += 1;
            continue;
        }

        if (/^---+$/.test(line.trim())) {
            elements.push(<hr className="md-hr" key={`hr-${i}`} />);
            i += 1;
            continue;
        }

        const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
        if (headingMatch) {
            const level = headingMatch[1].length;
            const text = headingMatch[2].trim();
            const id = slugify(text);
            const Tag = `h${level}`;
            elements.push(
                <Tag id={id} key={`h-${i}`} className={`md-h${level}`}>
                    {renderInline(text, `h-${i}`)}
                </Tag>
            );
            i += 1;
            continue;
        }

        if (line.trim().startsWith(">")) {
            const quoteLines = [];
            while (i < lines.length && lines[i].trim().startsWith(">")) {
                quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
                i += 1;
            }
            elements.push(
                <blockquote className="md-quote" key={`q-${i}`}>
                    {renderInline(quoteLines.join(" "), `q-${i}`)}
                </blockquote>
            );
            continue;
        }

        if (/^[-*]\s+/.test(line.trim())) {
            const items = [];
            while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
                items.push(lines[i].trim().replace(/^[-*]\s+/, ""));
                i += 1;
            }
            elements.push(
                <ul className="md-list" key={`ul-${i}`}>
                    {items.map((item, idx) => (
                        <li key={idx}>{renderInline(item, `ul-${i}-${idx}`)}</li>
                    ))}
                </ul>
            );
            continue;
        }

        if (/^\d+\.\s+/.test(line.trim())) {
            const items = [];
            while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
                items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
                i += 1;
            }
            elements.push(
                <ol className="md-list" key={`ol-${i}`}>
                    {items.map((item, idx) => (
                        <li key={idx}>{renderInline(item, `ol-${i}-${idx}`)}</li>
                    ))}
                </ol>
            );
            continue;
        }

        if (line.trim() === "") {
            i += 1;
            continue;
        }

        const paraLines = [];
        while (
            i < lines.length &&
            lines[i].trim() !== "" &&
            !lines[i].trim().startsWith("```") &&
            !/^(#{1,3})\s+/.test(lines[i]) &&
            !lines[i].trim().startsWith(">") &&
            !/^[-*]\s+/.test(lines[i].trim()) &&
            !/^\d+\.\s+/.test(lines[i].trim()) &&
            !/^---+$/.test(lines[i].trim())
        ) {
            paraLines.push(lines[i]);
            i += 1;
        }
        elements.push(
            <p className="md-p" key={`p-${i}`}>
                {renderInline(paraLines.join(" "), `p-${i}`)}
            </p>
        );
    }

    return <div className="markdown-body">{elements}</div>;
}

export default MarkdownRenderer;
