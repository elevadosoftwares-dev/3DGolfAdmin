import ReactMarkdown from 'react-markdown'
import { cn } from '@/lib/utils'

/** Links in authored content open in a new tab; raw HTML is never rendered. */
const components = {
  a: ({ node: _node, ...props }) => (
    <a {...props} target="_blank" rel="noopener noreferrer" className="text-primary underline" />
  ),
  h1: ({ node: _node, ...props }) => <h2 {...props} className="text-xl font-semibold" />,
  h2: ({ node: _node, ...props }) => <h3 {...props} className="text-lg font-semibold" />,
  h3: ({ node: _node, ...props }) => <h4 {...props} className="font-semibold" />,
  ul: ({ node: _node, ...props }) => <ul {...props} className="list-disc space-y-1 pl-6" />,
  ol: ({ node: _node, ...props }) => <ol {...props} className="list-decimal space-y-1 pl-6" />,
  blockquote: ({ node: _node, ...props }) => (
    <blockquote {...props} className="border-l-4 pl-4 text-muted-foreground" />
  ),
  code: ({ node: _node, ...props }) => (
    <code {...props} className="rounded bg-muted px-1 py-0.5 font-mono text-sm" />
  ),
  img: ({ node: _node, alt, ...props }) => (
    <img {...props} alt={alt ?? ''} className="h-auto max-w-full rounded-md" />
  ),
}

/**
 * Markdown written by admins (lesson text, instructions, questions), rendered safely.
 * @param {{ children: string | null | undefined, className?: string }} props
 */
export function Markdown({ children, className }) {
  if (!children) return null
  return (
    <div className={cn('grid gap-3 leading-relaxed wrap-anywhere', className)}>
      <ReactMarkdown components={components} skipHtml>
        {children}
      </ReactMarkdown>
    </div>
  )
}
