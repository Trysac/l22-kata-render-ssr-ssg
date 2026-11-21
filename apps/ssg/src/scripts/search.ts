/**
 * SSG search: no framework on the page. Reads the query from the URL, loads the static index and
 * renders the result list with the same markup as the React SearchView.
 */
import { fromIndex, parseSearch, search, type SearchIndexRow } from '@gallery/data';
import { paths } from '@gallery/routes';

export function renderStaticSearch(): void {
  const config = document.getElementById('g-search-config');
  if (!config) return; // islands variant: the React island does the work
  const base = config.dataset.base ?? '/';
  const indexUrl = config.dataset.index ?? '';
  const query = parseSearch(new URLSearchParams(location.search));
  const form = document.querySelector<HTMLFormElement>('form.g-search');
  if (form) {
    (form.elements.namedItem('q') as HTMLInputElement).value = query.q ?? '';
    (form.elements.namedItem('jam') as HTMLSelectElement).value = query.jam ?? '';
    (form.elements.namedItem('ai') as HTMLSelectElement).value = query.ai ?? '';
  }
  const status = document.querySelector<HTMLElement>('main [role="status"]');
  const list = document.querySelector<HTMLUListElement>('main ul.g-results');
  if (!status || !list) return;
  if (!query.q && !query.jam && !query.ai) {
    list.remove();
    return;
  }
  status.textContent = 'Loading the index…';
  const titles = new Map(
    [...(form?.querySelectorAll<HTMLOptionElement>('select[name="jam"] option') ?? [])].map((o) => [
      o.value,
      o.textContent,
    ]),
  );
  const p = paths(base);
  fetch(indexUrl)
    .then((r) =>
      r.ok ? (r.json() as Promise<SearchIndexRow[]>) : Promise.reject(new Error(String(r.status))),
    )
    .then((rows) => {
      const results = search(fromIndex(rows), query);
      status.textContent = `${String(results.length)} entries found.`;
      list.replaceChildren(
        ...results.map((e) => {
          const li = document.createElement('li');
          const a = document.createElement('a');
          a.href = p.entry(e.jamSlug, e.n);
          a.textContent = e.title;
          const meta = document.createElement('span');
          meta.className = 'g-muted';
          meta.textContent = `by ${e.teamName} · ${titles.get(e.jamSlug) ?? e.jamSlug}`;
          li.append(a, ' ', meta);
          if (e.aiDeclaration.used) {
            const badge = document.createElement('span');
            badge.className = 'g-badge';
            badge.textContent = 'AI used';
            li.append(badge);
          }
          return li;
        }),
      );
    })
    .catch(() => {
      status.textContent = 'The search index could not be loaded.';
    });
}
