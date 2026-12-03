import { Inject, Injectable, RendererFactory2 } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { BehaviorSubject, Observable } from 'rxjs';
import { map, shareReplay } from 'rxjs/operators';
import qbitTokens from '../../resources/qbit-design/tokens.json';
import vendoredNav from '../../resources/qbit-design/nav.json';
import { StateService } from '@app/services/state.service';

export const QBIT_ORIGIN = 'https://qbit.org';

// qbit.org's entry for this site is rendered as the explorer's own root link
// and marked active. Matching is by hostname, whatever the entry's label.
const EXPLORER_CANONICAL_HOST = 'mempool.qbit.org';

// The published contract is re-fetched on this cadence so the social links
// converge on qbit.org deploys without waiting for an explorer deploy.
const REFRESH_INTERVAL_MS = 10 * 60 * 1000;

// The published contract's nav.json. Its `links` and `items` describe the
// header qbit.org had before its redesign: they are checked as part of the
// contract's shape but not rendered (see QBIT_CHROME_LINKS below).
export interface QbitNavLink {
  label: string;
  href: string;
  external: boolean;
  /** The name of a dropdown glyph; optional. */
  icon?: string;
}

/** A labelled dropdown (contract `items`). */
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
  /** Additive (still version 1): plain links plus groups. Absent from older contracts. */
  items?: QbitNavItem[];
  social: QbitNavSocial;
}

/**
 * A link in qbit.org's header or footer. `href` is one of qbit.org's own
 * routes (root-relative) or an absolute URL.
 */
interface QbitChromeLink {
  label: string;
  href: string;
  /** Opens in a new tab, as qbit.org's links to its docs site and the socials do. */
  newTab?: boolean;
  /** The second line under the label in a dropdown panel. */
  description?: string;
}

// qbit.org's header and footer navigation, copied from its own
// (app/components/site/nav.ts there) and kept in step with it by hand. The
// published contract's `links` and `items` still list the header qbit.org
// had before its redesign, so the chrome doesn't render them; it does render
// the contract's social links.
const architecture: QbitChromeLink = { label: 'Architecture', href: '/architecture', description: 'How the pieces fit together.' };
const whitepaper: QbitChromeLink = { label: 'White paper', href: '/whitepaper', description: 'The full technical design.' };
const consensus: QbitChromeLink = { label: 'Consensus', href: '/consensus', description: 'The exact rules every node enforces.' };
const p2mr: QbitChromeLink = { label: 'P2MR spec', href: '/p2mr', description: 'How keys stay hidden until spent.' };
const rpcDocs: QbitChromeLink = { label: 'RPC docs', href: 'https://docs.qbit.org', newTab: true, description: 'For developers running Qbit Core.' };
// On qbit.org this opens the Qbit Core installer in place, which only its
// own pages can do; other sites link to the section that offers it
const runNode: QbitChromeLink = { label: 'Run a node', href: '/about#get-started', description: 'Install Qbit Core and check every block.' };
const changelog: QbitChromeLink = { label: 'Changelog', href: '/changelog', description: 'Every Qbit release, newest first.' };
const metrics: QbitChromeLink = { label: 'Metrics', href: '/metrics', description: 'Live hashrate, supply and blocks.' };
// this site: rendered as the explorer's own root link (isExplorerHost)
const explorer: QbitChromeLink = { label: 'Explorer', href: 'https://mempool.qbit.org', description: 'Every block and transaction.' };
const pool: QbitChromeLink = { label: 'Qbit Pool', href: '/pool', description: 'Mine with any SHA-256 machine.' };
const wallet: QbitChromeLink = { label: 'Wallet', href: '/wallet' };
const mine: QbitChromeLink = { label: 'Mine', href: '/mine' };
const ecosystem: QbitChromeLink = { label: 'Ecosystem', href: '/ecosystem' };
const press: QbitChromeLink = { label: 'Press', href: '/press' };

/** The header's links, ahead of its dropdowns. */
const QBIT_CHROME_LINKS: QbitChromeLink[] = [mine, wallet, architecture, ecosystem];

/** The header's dropdowns: labelled sections of links. */
const QBIT_CHROME_MENUS: { label: string; sections: { label: string; links: QbitChromeLink[] }[] }[] = [
  {
    label: 'Docs',
    sections: [
      { label: 'Read the design', links: [architecture, whitepaper, consensus, p2mr, rpcDocs] },
      { label: 'Run Qbit Core', links: [runNode, changelog] },
    ],
  },
  {
    label: 'Network',
    sections: [{ label: 'Watch it run', links: [metrics, explorer, pool] }],
  },
];

/**
 * qbit.org's label for the header's own links, in the mobile menu (bar any a
 * dropdown holds too) and as a footer column.
 */
export const QBIT_USE_LABEL = 'Use Qbit';

export interface QbitHeaderLink {
  label: string;
  description?: string;
  absoluteHref: string;
  isExplorerRoot: boolean;
  newTab?: boolean;
}

export interface QbitHeaderSection {
  label: string;
  links: QbitHeaderLink[];
}

export type QbitHeaderItem =
  | { kind: 'link'; link: QbitHeaderLink }
  | { kind: 'group'; label: string; sections: QbitHeaderSection[]; links: QbitHeaderLink[]; active: boolean };

export interface QbitFooterGroup {
  label: string;
  links: QbitHeaderLink[];
}

export interface QbitHeaderNav {
  /** The header row: qbit.org's links, then its dropdowns. */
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
 * Serves qbit.org's header and footer content: its design tokens and social
 * links from the vendored design contract (src/resources/qbit-design/), and
 * its navigation from the copy above. The vendored contract renders
 * synchronously; the published one is fetched from the same-origin
 * /qbit-design/ proxy at runtime and patched in if its content changed.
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
    const toHeaderLink = (link: QbitChromeLink): QbitHeaderLink => ({
      label: link.label,
      description: link.description,
      newTab: link.newTab,
      absoluteHref: this.resolveHref(link.href),
      isExplorerRoot: this.isExplorerHost(link.href),
    });
    const rowLinks = QBIT_CHROME_LINKS.map(toHeaderLink);
    const groups = QBIT_CHROME_MENUS.map((menu) => {
      const sections = menu.sections.map((section) => ({ label: section.label, links: section.links.map(toHeaderLink) }));
      return { label: menu.label, sections, links: sections.flatMap((section) => section.links) };
    });
    const inGroup = (link: QbitHeaderLink): boolean =>
      groups.some((group) => group.links.some((groupLink) => groupLink.absoluteHref === link.absoluteHref));
    const social = (label: string, href: string): QbitChromeLink => ({ label, href, newTab: true });
    // qbit.org's footer columns
    const columns: { label: string; links: QbitChromeLink[] }[] = [
      { label: 'Docs', links: [architecture, whitepaper, consensus, p2mr, rpcDocs, changelog] },
      { label: 'Network', links: [metrics, explorer, pool] },
      { label: QBIT_USE_LABEL, links: [wallet, mine, runNode, ecosystem] },
      { label: 'Community', links: [social('X', nav.social.x), social('Discord', nav.social.discord), social('GitHub', nav.social.github), press] },
    ];
    return {
      items: [
        ...rowLinks.map((link) => ({ kind: 'link' as const, link })),
        ...groups.map((group) => ({
          kind: 'group' as const,
          ...group,
          // the group holding this site's own entry is the active one, unless
          // the row shows that entry itself: then the link alone is marked
          active: group.links.some((link) => link.isExplorerRoot) && !rowLinks.some((link) => link.isExplorerRoot),
        })),
      ],
      mobileLinks: rowLinks.filter((link) => !inGroup(link)),
      footerGroups: columns.map((column) => ({ label: column.label, links: column.links.map(toHeaderLink) })),
      social: nav.social,
    };
  }

  // The entry pointing at this site's root (canonically mempool.qbit.org, or
  // whatever host is serving the explorer right now, e.g. a self-hosted
  // instance or a staging host) renders as the explorer's own active root
  // link. Deep links on the explorer host stay ordinary anchors, so an
  // addition like /docs can never be rewritten to the root.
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
