import { createIsland } from '@fumapress/astro/client';
import type { IslandProps } from '@fumapress/astro/config';
import { TOCScrollArea, useTOCItems } from 'fumadocs-ui/components/toc';
import { TOCEmpty, TOCItem, TOCItems } from 'fumadocs-ui/components/toc/clerk';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
} from 'fumadocs-ui/layouts/docs/page';
import type { app } from '../../press.config';

type Props = IslandProps<typeof app, 'docs'> & {
  editUrl: string;
};

function AccessibleTOC() {
  const items = useTOCItems();

  if (items.length === 0) {
    return (
      <div
        id="nd-toc-placeholder"
        className="hidden xl:layout:[--fd-toc-width:268px]"
      />
    );
  }

  return (
    <nav
      id="nd-toc"
      aria-label="On this page"
      className="sticky top-(--fd-docs-row-1) h-[calc(var(--fd-docs-height)-var(--fd-docs-row-1))] flex flex-col [grid-area:toc] w-(--fd-toc-width) pt-12 pe-4 pb-2 xl:layout:[--fd-toc-width:268px] max-xl:hidden"
    >
      <p
        id="toc-title"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-fd-muted-foreground"
      >
        On this page
      </p>
      <TOCScrollArea className="ms-px">
        <TOCItems>
          {items.length === 0 && <TOCEmpty />}
          {items.map((item) => (
            <TOCItem key={item.url} item={item} />
          ))}
        </TOCItems>
      </TOCScrollArea>
    </nav>
  );
}

export const DocsIsland = createIsland(
  ({ layoutProps, pageData, toc, editUrl, children }: Props) => (
    <DocsLayout {...layoutProps}>
      <DocsPage
        toc={toc}
        full={pageData.full}
        breadcrumb={{ enabled: true, includeRoot: false, includePage: false }}
        tableOfContent={{ component: <AccessibleTOC /> }}
        tableOfContentPopover={{ style: 'clerk' }}
      >
        <DocsTitle>{pageData.title}</DocsTitle>
        {pageData.description && (
          <DocsDescription>{pageData.description}</DocsDescription>
        )}
        <DocsBody>{children}</DocsBody>
        <footer className="dorn-source">
          <a href={editUrl} target="_blank" rel="noopener noreferrer">
            Edit this page on GitHub
          </a>
        </footer>
      </DocsPage>
    </DocsLayout>
  ),
);
