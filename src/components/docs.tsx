import { useMemo } from 'react';
import { navigate } from 'astro:transitions/client';
import { rendererFromSerialized } from '@fumadocs/local-md/client';
import type { MarkdownRendererSerializedOptions } from '@fumadocs/local-md';
import { type SerializedPageTree, useFumadocsLoader } from 'fumadocs-core/source/client';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { DocsBody, DocsPage } from 'fumadocs-ui/layouts/docs/page';
import defaultComponents from 'fumadocs-ui/mdx';
import { RootProvider } from 'fumadocs-ui/provider/astro';
import { base } from '../lib/urls';
import Search from './search';

interface Props {
  pathname: string;
  params: Record<string, string | undefined>;
  tree: SerializedPageTree;
  render: MarkdownRendererSerializedOptions;
  githubUrl: string;
  commit: string;
}

export function Docs({ pathname, params, tree, render, githubUrl, commit }: Props) {
  const data = useFumadocsLoader({ tree });
  const renderer = useMemo(() => rendererFromSerialized(render), [render]);
  const { body, toc } = renderer.renderSync(defaultComponents);

  return (
    <RootProvider pathname={pathname} params={params} navigate={navigate} search={{ SearchDialog: Search }}>
      <DocsLayout
        tree={data.tree}
        nav={{
          url: base,
          title: <img className="dorn-wordmark" src={`${base}dorn-wordmark.svg`} width="100" alt="Dorn documentation" />,
        }}
        links={[{ text: 'Dorn website', url: 'https://dorn-project.github.io/' }]}
        githubUrl="https://github.com/dorn-project/dorn"
      >
        <DocsPage toc={toc}>
          <DocsBody>{body}</DocsBody>
          <footer className="dorn-source">
            <a href={githubUrl}>Page source</a> · Dorn <code>{commit.slice(0, 12)}</code>
          </footer>
        </DocsPage>
      </DocsLayout>
    </RootProvider>
  );
}
