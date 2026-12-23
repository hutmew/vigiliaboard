import { ChevronRight } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'

type ExpandableCardProps = Pick<ComponentProps<typeof Collapsible>, 'open' | 'defaultOpen' | 'onOpenChange'> & {
  title: ReactNode
  meta?: ReactNode
  children: ReactNode
}

export function ExpandableCard({ title, meta, children, ...props }: ExpandableCardProps) {
  return (
    <Collapsible render={<Card className="gap-0 py-0" />} {...props}>
      <CollapsibleTrigger className="group flex w-full items-center gap-2 p-4 text-left font-medium hover:bg-muted focus-visible:-outline-offset-2">
        <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-aria-expanded:rotate-90" />
        {title}
        {meta && <span className="ml-auto text-right text-xs font-regular text-muted-foreground">{meta}</span>}
      </CollapsibleTrigger>
      <CollapsibleContent>
        <CardContent className="border-t py-4">{children}</CardContent>
      </CollapsibleContent>
    </Collapsible>
  )
}
