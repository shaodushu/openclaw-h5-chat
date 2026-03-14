import React, { useMemo } from 'react';
import { cn } from '@/lib/utils';

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

export default function MarkdownRenderer({ content, className }: MarkdownRendererProps) {
  const renderedContent = useMemo(() => {
    return renderMarkdown(content);
  }, [content]);

  return (
    <div className={cn("prose prose-invert max-w-none", className)}>
      {renderedContent}
    </div>
  );
}

function renderMarkdown(text: string): React.ReactNode {
  if (!text) return null;

  const lines = text.split('\n');
  const elements: React.ReactNode[] = [];
  let inCodeBlock = false;
  let codeBlockContent: string[] = [];
  let codeLanguage = '';

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // 处理代码块
    if (line.startsWith('```')) {
      if (!inCodeBlock) {
        inCodeBlock = true;
        codeLanguage = line.slice(3).trim();
        codeBlockContent = [];
      } else {
        inCodeBlock = false;
        elements.push(
          <pre key={`code-${i}`} className="bg-gray-900 rounded-lg p-4 my-3 overflow-x-auto">
            <code className={`language-${codeLanguage || 'plaintext'}`}>
              {codeBlockContent.join('\n')}
            </code>
          </pre>
        );
      }
      continue;
    }

    if (inCodeBlock) {
      codeBlockContent.push(line);
      continue;
    }

    // 处理标题
    if (line.match(/^#{1,6}\s/)) {
      const match = line.match(/^(#{1,6})\s+(.*)$/);
      if (match) {
        const [, hashes, title] = match;
        const level = hashes.length;
        const Tag = `h${level}` as keyof JSX.IntrinsicElements;
        elements.push(
          React.createElement(Tag, { 
            key: `h${level}-${i}`, 
            className: `mt-4 mb-2 font-bold text-${level === 1 ? 'xl' : level === 2 ? 'lg' : 'base'}`
          }, title)
        );
        continue;
      }
    }

    // 处理列表
    if (line.match(/^[\*\-\+]\s/)) {
      const content = line.slice(2);
      elements.push(
        <li key={`li-${i}`} className="ml-4 list-disc">
          {content}
        </li>
      );
      continue;
    }

    // 处理数字列表
    if (line.match(/^\d+\.\s/)) {
      const content = line.replace(/^\d+\.\s/, '');
      elements.push(
        <li key={`li-${i}`} className="ml-4 list-decimal">
          {content}
        </li>
      );
      continue;
    }

    // 处理引用
    if (line.startsWith('> ')) {
      const content = line.slice(2);
      elements.push(
        <blockquote key={`blockquote-${i}`} className="border-l-4 border-blue-500 pl-4 my-2 text-gray-300 italic">
          {content}
        </blockquote>
      );
      continue;
    }

    // 处理水平线
    if (line.match(/^---$|^___$|^\*\*\*$/)) {
      elements.push(<hr key={`hr-${i}`} className="my-4 border-gray-700" />);
      continue;
    }

    // 处理加粗和斜体
    let processedLine = line;
    const boldItalicPattern = /\*\*\*(.*?)\*\*\*/g;
    const boldPattern = /\*\*(.*?)\*\*/g;
    const italicPattern = /\*(.*?)\*/g;
    const inlineCodePattern = /`(.*?)`/g;

    // 内联代码
    processedLine = processedLine.replace(inlineCodePattern, (_, code) => {
      return `<code class="bg-gray-800 px-1 py-0.5 rounded text-sm font-mono text-gray-200">${code}</code>`;
    });

    // 粗斜体
    processedLine = processedLine.replace(boldItalicPattern, (_, text) => {
      return `<strong class="font-bold italic">${text}</strong>`;
    });

    // 粗体
    processedLine = processedLine.replace(boldPattern, (_, text) => {
      return `<strong class="font-bold">${text}</strong>`;
    });

    // 斜体
    processedLine = processedLine.replace(italicPattern, (_, text) => {
      return `<em class="italic">${text}</em>`;
    });

    // 处理链接
    const linkPattern = /\[(.*?)\]\((.*?)\)/g;
    processedLine = processedLine.replace(linkPattern, (_, text, url) => {
      return `<a href="${url}" class="text-blue-400 hover:text-blue-300 underline" target="_blank" rel="noopener noreferrer">${text}</a>`;
    });

    // 处理图片
    const imagePattern = /!\[(.*?)\]\((.*?)\)/g;
    processedLine = processedLine.replace(imagePattern, (_, alt, src) => {
      return `<img src="${src}" alt="${alt}" class="rounded-lg max-w-sm my-2" />`;
    });

    // 空行处理
    if (processedLine.trim() === '') {
      elements.push(<br key={`br-${i}`} />);
    } else {
      elements.push(
        <p key={`p-${i}`} className="my-2" dangerouslySetInnerHTML={{ __html: processedLine }} />
      );
    }
  }

  // 如果最后还在代码块中
  if (inCodeBlock && codeBlockContent.length > 0) {
    elements.push(
      <pre key="code-final" className="bg-gray-900 rounded-lg p-4 my-3 overflow-x-auto">
        <code className={`language-${codeLanguage || 'plaintext'}`}>
          {codeBlockContent.join('\n')}
        </code>
      </pre>
    );
  }

  return elements;
}