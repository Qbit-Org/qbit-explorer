import { Inject, Injectable, RendererFactory2 } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { BehaviorSubject, Observable } from 'rxjs';
import { map, shareReplay } from 'rxjs/operators';
import qbitTokens from '../../resources/qbit-design/tokens.json';
import vendoredNav from '../../resources/qbit-design/nav.json';
import { StateService } from '@app/services/state.service';

export const QBIT_ORIGIN = 'https://qbit.org';

// The published contract's entry for this site, rendered as the explorer's
// own root link and marked active. Matching is by hostname so the contract
// stays free to relabel or restyle the entry.
const EXPLORER_CANONICAL_HOST = 'mempool.qbit.org';

// The published contract is re-fetched on this cadence so header content
// converges on qbit.org deploys without waiting for an explorer deploy.
const REFRESH_INTERVAL_MS = 10 * 60 * 1000;

export interface QbitNavLink {
  label: string;
  href: string;
  external: boolean;
  /** One of qbit.org's dropdown glyphs (see QBIT_NAV_ICON_PATHS); optional. */
  icon?: string;
}

/** A labelled dropdown in qbit.org's header (contract `items`). */
export interface QbitNavGroup {
  label: string;
  links: QbitNavLink[];
}

export type QbitNavItem = QbitNavLink | QbitNavGroup;

export interface QbitNavSocial {
  github: string;
  x: string;
  discord: string;
}

export interface QbitNav {
  version: number;
  /**
   * qbit.org's announcement bar, which it no longer shows. The contract still
   * carries the last one; nothing here reads it, and it may go.
   */
  banner?: { text: string; href: string };
  links: QbitNavLink[];
  /**
   * Additive (still version 1): the header's structure, plain links plus
   * groups. Absent from older contracts, which render `links` flat.
   */
  items?: QbitNavItem[];
  social: QbitNavSocial;
}

export interface QbitHeaderLink extends QbitNavLink {
  absoluteHref: string;
  isExplorerRoot: boolean;
  newTab?: boolean;
}

export type QbitHeaderItem =
  | { kind: 'link'; link: QbitHeaderLink }
  | { kind: 'group'; label: string; links: QbitHeaderLink[]; active: boolean };

export interface QbitFooterGroup {
  label: string;
  links: QbitHeaderLink[];
}

export interface QbitHeaderNav {
  links: QbitHeaderLink[];
  /**
   * What the header row renders: the contract's `items` (else `links` as
   * plain items), the links ahead of the dropdowns as on qbit.org.
   */
  items: QbitHeaderItem[];
  /**
   * The mobile menu's first group, under QBIT_USE_LABEL: the row's links,
   * bar any a dropdown holds as well, which the menu lists once, in that
   * dropdown's group.
   */
  mobileLinks: QbitHeaderLink[];
  footerGroups: QbitFooterGroup[];
  social: QbitNavSocial;
}

/**
 * qbit.org's label for the header's own links, in the mobile menu and as a
 * footer column. The contract doesn't carry it, so it is kept in sync by hand.
 */
export const QBIT_USE_LABEL = 'Use Qbit';

/**
 * qbit.org's dropdown glyphs (24px outline paths, drawn with currentColor),
 * keyed by the contract's `icon` names. An unknown name renders no icon.
 */
export const QBIT_NAV_ICON_PATHS: Record<string, string[]> = {
  layers: ['m12 2 10 5-10 5L2 7z', 'm2 17 10 5 10-5', 'm2 12 10 5 10-5'],
  file: [
    'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z',
    'M14 2v6h6',
    'M16 13H8',
    'M16 17H8',
  ],
  shield: ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', 'm9 12 2 2 4-4'],
  key: [
    'M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z',
    'M16.5 7.5h.01',
  ],
  chart: ['M3 3v18h18', 'M18 17V9', 'M13 17V5', 'M8 17v-3'],
  blocks: ['M3 3h7v7H3z', 'M14 3h7v7h-7z', 'M14 14h7v7h-7z', 'M3 14h7v7H3z'],
};

/**
 * Serves the vendored qbit.org design contract (src/resources/qbit-design/)
 * to the header and footer. The vendored copy renders synchronously; the
 * published contract is fetched from the same-origin /qbit-design/ proxy at
 * runtime and patched in if its content changed.
 */
@Injectable({
  providedIn: 'root'
})
export class QbitDesignService {
  readonly tokens = qbitTokens;
  private nav$ = new BehaviorSubject<QbitNav>(vendoredNav as QbitNav);

  readonly headerNav$: Observable<QbitHeaderNav> = this.nav$.pipe(
    map((nav) => this.toHeaderNav(nav)),
    shareReplay(1),
  );

  constructor(
    private stateService: StateService,
    @Inject(DOCUMENT) private document: Document,
    private rendererFactory: RendererFactory2,
  ) {
    this.applyTokens();
    // The server renders the vendored copy: the refresh interval would keep
    // its render from ever finishing
    if (!this.stateService.isBrowser) {
      return;
    }
    // With qbit.org's header and footer turned off, nothing here needs its
    // published contract, so this instance doesn't contact it at all
    if (!this.stateService.env.QBIT_SITE_CHROME) {
      return;
    }
    this.refreshFromPublished();
    if (typeof window !== 'undefined' && typeof window.setInterval === 'function') {
      window.setInterval(() => this.refreshFromPublished(), REFRESH_INTERVAL_MS);
    }
  }

  resolveHref(href: string): string {
    try {
      return new URL(href, QBIT_ORIGIN).toString();
    } catch {
      return QBIT_ORIGIN;
    }
  }

  private toHeaderNav(nav: QbitNav): QbitHeaderNav {
    const toHeaderLink = (link: QbitNavLink): QbitHeaderLink => ({
      ...link,
      absoluteHref: this.resolveHref(link.href),
      isExplorerRoot: this.isExplorerHost(link.href),
    });
    const links = nav.links.map(toHeaderLink);
    const contractItems: (QbitHeaderLink | { label: string; links: QbitHeaderLink[] })[] = nav.items
      ? nav.items.map((item) => 'links' in item ? { label: item.label, links: item.links.map(toHeaderLink) } : toHeaderLink(item))
      : links;
    const rowLinks = contractItems.filter((item): item is QbitHeaderLink => !('links' in item));
    const groups = contractItems.filter((item): item is { label: string; links: QbitHeaderLink[] } => 'links' in item);
    // qbit.org's row: its links, then its dropdowns. The contract lists them
    // in the earlier header's order, so each kind keeps its own order here
    const items: QbitHeaderItem[] = [
      ...rowLinks.map((link) => ({ kind: 'link' as const, link })),
      ...groups.map((group) => ({
        kind: 'group' as const,
        label: group.label,
        links: group.links,
        // the group holding this site's own entry is the active one, unless
        // the row shows that entry itself: then the link alone is marked
        active: group.links.some((link) => link.isExplorerRoot) && !rowLinks.some((link) => link.isExplorerRoot),
      })),
    ];
    const inGroup = (link: QbitHeaderLink): boolean =>
      groups.some((group) => group.links.some((groupLink) => groupLink.absoluteHref === link.absoluteHref));
    return {
      links,
      items,
      mobileLinks: rowLinks.filter((link) => !inGroup(link)),
      footerGroups: this.toFooterGroups(rowLinks, groups, nav.social, toHeaderLink),
      social: nav.social,
    };
  }

  // qbit.org's footer columns: its dropdowns under their own labels (Docs
  // also takes the RPC docs and the changelog), the header's own links, bar
  // Home, under QBIT_USE_LABEL, and Community: the social links and Press.
  // The contract doesn't carry the footer-only pages, the column labels or
  // the order, so those are kept in sync by hand. qbit.org's "Run a node"
  // entry opens its installer in place, which only its own pages can do, so
  // it is left out here.
  private toFooterGroups(
    rowLinks: QbitHeaderLink[],
    groups: { label: string; links: QbitHeaderLink[] }[],
    social: QbitNavSocial,
    toHeaderLink: (link: QbitNavLink) => QbitHeaderLink,
  ): QbitFooterGroup[] {
    const external = (label: string, href: string): QbitHeaderLink => ({ ...toHeaderLink({ label, href, external: true }), newTab: true });
    const columns: QbitFooterGroup[] = groups.map((group) => ({ label: group.label, links: [...group.links] }));
    let docs = columns.find((column) => column.label === 'Docs');
    if (!docs) {
      docs = { label: 'Docs', links: [] };
      columns.unshift(docs);
    }
    docs.links.push(
      external('RPC Docs', 'https://docs.qbit.org'),
      toHeaderLink({ label: 'Changelog', href: '/changelog', external: false }),
    );
    const home = this.resolveHref('/');
    return [
      ...columns,
      { label: QBIT_USE_LABEL, links: rowLinks.filter((link) => link.absoluteHref !== home) },
      {
        label: 'Community',
        links: [
          external('X', social.x),
          external('Discord', social.discord),
          external('GitHub', social.github),
          toHeaderLink({ label: 'Press', href: '/press', external: false }),
        ],
      },
    ];
  }

  // The contract entry pointing at this site's root (canonically
  // mempool.qbit.org, or whatever host is serving the explorer right now,
  // e.g. a self-hosted instance or a staging host) renders as the
  // explorer's own active root link. Deep links on the explorer host stay
  // ordinary anchors, so an editorial addition like /docs can never be
  // rewritten to the root.
  private isExplorerHost(href: string): boolean {
    let url: URL;
    try {
      url = new URL(href, QBIT_ORIGIN);
    } catch {
      return false;
    }
    const hostMatches = url.hostname === EXPLORER_CANONICAL_HOST
      || (typeof window !== 'undefined' && url.hostname === window.location.hostname);
    return hostMatches
      && (url.pathname === '/' || url.pathname === '')
      && url.search === ''
      && url.hash === '';
  }

  // expose the design tokens as CSS custom properties for the header/footer
  // stylesheets, so vendored contract values are never duplicated in SCSS.
  // qbit.org is dark-only, so the contract's dark palette (colorDark) is the
  // one published under the --qbit-* names; there is no light/dark switch.
  private applyTokens(): void {
    const properties: [string, string][] = [
      ...Object.entries(this.tokens.colorDark).map(([name, value]): [string, string] =>
        [`--qbit-${name.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}`, value]),
      ['--qbit-font-sans', this.tokens.font.sans],
      ['--qbit-font-mono', this.tokens.font.mono],
      ['--qbit-font-display', this.tokens.font.display],
      ['--qbit-header-height', `${this.tokens.header.heightPx}px`],
      ['--qbit-header-max-width', `${this.tokens.header.maxWidthPx}px`],
    ];
    if (this.stateService.isBrowser) {
      const style = this.document.documentElement.style;
      for (const [name, value] of properties) {
        style.setProperty(name, value);
      }
      return;
    }
    // On the server, domino's style parser throws on custom properties, so
    // the rendered page gets them in a <style> element. As generate-config.js
    // does for the pre-boot skeleton, skip any value that could end the rule
    // or the element.
    const rules = properties.filter(([, value]) => !/[{};<>]/.test(value)).map(([name, value]) => `${name}:${value}`);
    const renderer = this.rendererFactory.createRenderer(null, null);
    const element = renderer.createElement('style');
    renderer.setAttribute(element, 'id', 'qbit-design-tokens');
    renderer.appendChild(element, renderer.createText(`:root{${rules.join(';')}}`));
    renderer.appendChild(this.document.head, element);
  }

  private async refreshFromPublished(): Promise<void> {
    if (typeof window === 'undefined' || typeof fetch !== 'function') {
      return;
    }
    try {
      // credentials: 'omit' so deployment session cookies never ride along
      // to the external design-contract origin behind the proxy
      const response = await fetch('/qbit-design/nav.json', { credentials: 'omit' });
      if (!response.ok) {
        return;
      }
      const published = await response.json();
      if (!this.isValidNav(published)) {
        return;
      }
      if (JSON.stringify(published) !== JSON.stringify(this.nav$.value)) {
        this.nav$.next(published);
      }
    } catch {
      // not reachable (dev server, offline, contract not published yet):
      // keep rendering the vendored copy
    }
  }

  private isValidNav(nav: any): nav is QbitNav {
    const isString = (value: any): boolean => typeof value === 'string' && value.length > 0;
    // Schema-only: the published contract is authoritative for content, so a
    // fetch is rejected (keeping the last-known-good copy) only when it is
    // structurally unusable, never for editorial choices.
    const isLink = (link: any): boolean => isString(link?.label) && isString(link?.href)
      && typeof link?.external === 'boolean' && (link.icon === undefined || isString(link.icon));
    // any item carrying `links` is a group, as toHeaderNav (and qbit.org)
    // discriminate, so a link-shaped item with a non-array `links` fails here
    const isItem = (item: any): boolean => item?.links !== undefined
      ? Array.isArray(item.links) && isString(item.label) && item.links.length > 0 && item.links.every(isLink)
      : isLink(item);
    // banner is not checked: nothing renders it (see QbitNav.banner)
    return nav?.version === 1
      && Array.isArray(nav.links) && nav.links.length > 0
      && nav.links.every(isLink)
      && (nav.items === undefined || (Array.isArray(nav.items) && nav.items.length > 0 && nav.items.every(isItem)))
      && isString(nav.social?.github) && isString(nav.social?.x) && isString(nav.social?.discord);
  }
}
