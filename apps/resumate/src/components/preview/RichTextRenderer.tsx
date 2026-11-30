import React from 'react';
import { isSafeHref, type RichTextNode } from '../../model/schema';

interface RichTextRendererProps {
  content?: RichTextNode | string | null;
  className?: string;
}

function renderTextWithMarks(node: RichTextNode, key: string | number): React.ReactNode {
  let element: React.ReactNode = node.text ?? '';

  if (node.marks && node.marks.length > 0) {
    element = node.marks.reduce<React.ReactNode>((acc, mark, markIndex) => {
      const markKey = `${key}-m-${markIndex}`;

      if (mark.type === 'bold') return <strong key={markKey}>{acc}</strong>;
      if (mark.type === 'italic') return <em key={markKey}>{acc}</em>;
      if (mark.type === 'underline') return <u key={markKey}>{acc}</u>;
      if (mark.type === 'link') {
        if (!isSafeHref(mark.attrs.href)) return acc;
        return (
          <a
            key={markKey}
            href={mark.attrs.href}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2"
            style={{ color: 'inherit' }}
          >
            {acc}
          </a>
        );
      }
      return acc;
    }, element);
  }

  return <React.Fragment key={key}>{element}</React.Fragment>;
}

function renderNode(node: RichTextNode, index: number): React.ReactNode {
  const key = `rt-${node.type}-${index}`;

  if (node.type === 'text') return renderTextWithMarks(node, key);
  if (node.type === 'hardBreak') return <br key={key} />;

  const children = (node.content ?? []).map((child, childIndex) => renderNode(child, childIndex));

  if (node.type === 'doc') return <div key={key}>{children}</div>;
  if (node.type === 'paragraph') {
    return children.length === 0 ? null : <p key={key}>{children}</p>;
  }
  if (node.type === 'bulletList') {
    return (
      <ul key={key} className="list-disc pl-5">
        {children}
      </ul>
    );
  }
  if (node.type === 'orderedList') {
    const start = typeof node.attrs?.order === 'number' ? node.attrs.order : 1;
    return (
      <ol key={key} className="list-decimal pl-5" start={start}>
        {children}
      </ol>
    );
  }
  return <li key={key}>{children}</li>;
}

export const RichTextRenderer: React.FC<RichTextRendererProps> = ({ content, className = '' }) => {
  if (!content) return null;

  if (typeof content === 'string') {
    const paragraphs = content.split('\n').filter(Boolean);
    if (paragraphs.length <= 1) {
      return <p className={className}>{content}</p>;
    }
    return (
      <div className={`space-y-1 ${className}`}>
        {paragraphs.map((paragraph, index) => (
          <p key={index}>{paragraph}</p>
        ))}
      </div>
    );
  }

  return <div className={`rich-text-content space-y-1 leading-relaxed ${className}`}>{renderNode(content, 0)}</div>;
};
