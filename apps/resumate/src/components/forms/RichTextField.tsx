import React, { useEffect } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import { Bold, Italic, Underline as UnderlineIcon, Link as LinkIcon, List, ListOrdered } from 'lucide-react';
import { isSafeHref, type RichTextNode } from '../../model/schema';
import { createEmptyDoc, sanitizeRichText } from '../../model/richtext';

export interface RichTextFieldProps {
  value?: RichTextNode;
  onChange?: (val: RichTextNode) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}

export const RichTextField: React.FC<RichTextFieldProps> = ({
  value,
  onChange,
  placeholder,
  ariaLabel,
  className = '',
}) => {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: false,
        codeBlock: false,
        blockquote: false,
        horizontalRule: false,
        code: false,
        strike: false,
        link: false,
        underline: false,
      }),
      Underline,
      Link.configure({
        autolink: false,
        openOnClick: false,
        validate: (url) => isSafeHref(url),
      }),
    ],
    content: (sanitizeRichText(value) ?? createEmptyDoc()) as unknown as Record<string, unknown>,
    editorProps: {
      attributes: {
        class: 'prose-sm min-h-[90px] p-3 focus:outline-none text-[#1B302B] text-sm leading-relaxed',
        'data-placeholder': placeholder || '',
        'aria-label': ariaLabel || placeholder || 'Rich text editor',
      },
    },
    onUpdate: ({ editor: activeEditor }) => {
      const sanitized = sanitizeRichText(activeEditor.getJSON());
      if (sanitized) onChange?.(sanitized);
    },
  });

  useEffect(() => {
    if (!editor) return;
    const next = sanitizeRichText(value) ?? createEmptyDoc();
    if (JSON.stringify(editor.getJSON()) !== JSON.stringify(next)) {
      editor.commands.setContent(next);
    }
  }, [editor, value]);

  if (!editor) {
    return (
      <div className={`border border-[#DCE2DB] rounded-lg bg-white p-3 min-h-[120px] animate-pulse ${className}`}>
        <div className="h-4 bg-[#F5F6F2] rounded w-1/3 mb-2" />
        <div className="h-4 bg-[#F5F6F2] rounded w-2/3" />
      </div>
    );
  }

  const setLink = () => {
    if (editor.isActive('link')) {
      editor.chain().focus().unsetLink().run();
      return;
    }
    const previousUrl = editor.getAttributes('link').href as string | undefined;
    const url = window.prompt('Enter link URL (https:// or mailto:)', previousUrl || 'https://');
    if (url === null) return;
    if (url.trim() === '') {
      editor.chain().focus().unsetLink().run();
      return;
    }
    if (!isSafeHref(url)) return;
    editor.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run();
  };

  const toolbarButtonClass = (isActive: boolean) =>
    `p-1.5 rounded transition-colors duration-150 flex items-center justify-center text-xs focus:ring-2 focus:ring-[#176F62] focus:outline-none ${
      isActive
        ? 'bg-[#E8F3ED] text-[#176F62] font-semibold'
        : 'text-[#65716B] hover:text-[#1B302B] hover:bg-[#F5F6F2]'
    }`;

  return (
    <div className={`border border-[#DCE2DB] rounded-lg bg-white focus-within:ring-2 focus-within:ring-[#176F62] focus-within:border-transparent transition-shadow ${className}`}>
      <div className="flex flex-wrap items-center gap-1 px-2.5 py-1.5 border-b border-[#DCE2DB] bg-[#F5F6F2]/50 rounded-t-lg">
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={toolbarButtonClass(editor.isActive('bold'))}
          aria-label="Format bold"
          title="Bold (Ctrl+B)"
        >
          <Bold className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={toolbarButtonClass(editor.isActive('italic'))}
          aria-label="Format italic"
          title="Italic (Ctrl+I)"
        >
          <Italic className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          className={toolbarButtonClass(editor.isActive('underline'))}
          aria-label="Format underline"
          title="Underline (Ctrl+U)"
        >
          <UnderlineIcon className="w-3.5 h-3.5" />
        </button>

        <div className="h-4 w-[1px] bg-[#DCE2DB] mx-0.5" />

        <button
          type="button"
          onClick={setLink}
          className={toolbarButtonClass(editor.isActive('link'))}
          aria-label={editor.isActive('link') ? 'Remove link' : 'Insert link'}
          title="Link"
        >
          <LinkIcon className="w-3.5 h-3.5" />
        </button>

        <div className="h-4 w-[1px] bg-[#DCE2DB] mx-0.5" />

        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={toolbarButtonClass(editor.isActive('bulletList'))}
          aria-label="Bullet list"
          title="Bullet List"
        >
          <List className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={toolbarButtonClass(editor.isActive('orderedList'))}
          aria-label="Numbered list"
          title="Numbered List"
        >
          <ListOrdered className="w-3.5 h-3.5" />
        </button>
      </div>

      <EditorContent editor={editor} />
    </div>
  );
};
