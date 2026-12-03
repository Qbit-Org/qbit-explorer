import { Component, OnInit, Input, QueryList, AfterViewInit, ViewChildren } from '@angular/core';
import { Env, StateService } from '@app/services/state.service';
import { Observable, merge, of, Subject, Subscription } from 'rxjs';
import { tap, takeUntil } from 'rxjs/operators';
import { ActivatedRoute } from '@angular/router';
import { faqData, restApiDocsData, wsApiDocsData, electrumApiDocsData } from '@app/docs/api-docs/api-docs-data';
import { FaqTemplateDirective } from '@app/docs/faq-template/faq-template.component';

// renamed or removed doc fragments, so old links still open the matching entry
const renamedFragments = new Map<string, string>([
  ['how-do-mempool-goggles-work', 'how-do-transaction-filters-work'],
  ['host-my-own-instance-raspberry-pi', 'host-my-own-instance-server'],
]);

@Component({
  selector: 'app-api-docs',
  templateUrl: './api-docs.component.html',
  styleUrls: ['./api-docs.component.scss'],
  standalone: false,
})
export class ApiDocsComponent implements OnInit, AfterViewInit {
  private destroy$: Subject<any> = new Subject<any>();
  plainHostname = document.location.hostname;
  electrsPort = 0;
  // A websocket example's payload field: testnet4's examples that name an address have their own, so the payload
  // matches the response, which testnet4 takes from codeSampleTestnet
  wsPayloadKey: 'payload' | 'payloadTestnet' = 'payload';
  hostname = document.location.hostname;
  network$: Observable<string>;
  active = 0;
  env: Env;
  code: any;
  baseNetworkUrl = '';
  @Input() whichTab: string;
  desktopDocsNavPosition = 'relative';
  // for updateDocsNavPosition: the desktop nav's offset from its parent's top
  // while it sits in the page, and where it pins, with the window width that
  // was measured at
  private docsNavOffset: number | null = null;
  private docsNavPinnedTop = 0;
  private docsNavPinnedForWidth: number | null = null;
  faq: any[];
  restDocs: any[];
  wsDocs: any;
  electrumDocs: any[];
  screenWidth: number;
  officialMempoolInstance: boolean;
  runningElectrs: boolean;
  auditEnabled: boolean;
  mobileViewport: boolean = false;
  timeLtrSubscription: Subscription;
  timeLtr: boolean = this.stateService.timeLtr.value;

  @ViewChildren(FaqTemplateDirective) faqTemplates: QueryList<FaqTemplateDirective>;
  dict = {};

  constructor(
    private stateService: StateService,
    private route: ActivatedRoute,
  ) { }

  ngAfterContentChecked() {
    if (this.faqTemplates) {
      this.faqTemplates.forEach((x) => this.dict[x.type] = x.template);
    }
    this.updateDocsNavPosition();
    this.mobileViewport = window.innerWidth <= 992;
  }

  ngAfterViewInit() {
    const that = this;
    setTimeout( () => {
      const fragment = renamedFragments.get( this.route.snapshot.fragment ) ?? this.route.snapshot.fragment;
      if( fragment ) {
        this.openEndpointContainer( fragment );
        if (document.getElementById( fragment )) {
          const vOffset = this.anchorOffset();
          window.scrollTo({
            top: document.getElementById( fragment ).offsetTop - vOffset
          });
        }
      }
      window.addEventListener('scroll', that.onDocScroll, { passive: true });
    }, 1 );
  }

  ngOnInit(): void {
    this.env = this.stateService.env;
    this.officialMempoolInstance = this.env.OFFICIAL_MEMPOOL_SPACE;
    this.stateService.backend$.pipe(takeUntil(this.destroy$)).subscribe((backend) => {
      this.runningElectrs = !!(backend == 'esplora');
    });
    this.auditEnabled = this.env.AUDIT;
    this.network$ = merge(of(''), this.stateService.networkChanged$).pipe(
      tap((network: string) => {
        if (this.env.BASE_MODULE === 'mempool' && network !== '' && this.env.ROOT_NETWORK === '') {
          this.baseNetworkUrl = `/${network}`;
        }
        return network;
      })
    );

    if (document.location.port !== '') {
      this.hostname = `${this.hostname}:${document.location.port}`;
    }

    this.hostname = `${document.location.protocol}//${this.hostname}`;

    this.faq = faqData;
    this.restDocs = restApiDocsData;
    this.wsDocs = wsApiDocsData;
    this.electrumDocs = electrumApiDocsData;

    this.network$.pipe(takeUntil(this.destroy$)).subscribe((network) => {
      this.active = 0;
      this.wsPayloadKey = ['testnet', 'testnet4'].includes(network) ? 'payloadTestnet' : 'payload';
      switch( network ) {
        case '':
          this.electrsPort = 50002; break;
        case 'mainnet':
          this.electrsPort = 50002; break;
        case 'testnet':
          this.electrsPort = 60002; break;
        case 'testnet4':
          this.electrsPort = 40002; break;
        case 'signet':
          this.electrsPort = 60602; break;
      }
    });

    this.timeLtrSubscription = this.stateService.timeLtr.subscribe((ltr) => {
      this.timeLtr = !!ltr;
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next(true);
    this.destroy$.complete();
    window.removeEventListener('scroll', this.onDocScroll);
    this.timeLtrSubscription.unsubscribe();
  }

  onDocScroll() {
    // the scroll itself runs change detection, and ngAfterContentChecked
    // places the nav
  }

  // The desktop nav scrolls with the page until it reaches its pinned place
  // under the chrome (#doc-nav-desktop.fixed in the stylesheet: 1.5rem below
  // the pinned chrome, less the nav's own 15px negative margin), and stays
  // there from then on. Its own place is read from its parent, which stays
  // in the page's flow while the nav is pinned, so a change in what is above
  // it (the testnet notice going, a tab's content arriving) moves the point
  // with it. This runs on every change detection, so the chrome's height is
  // measured once for each window width.
  private updateDocsNavPosition(): void {
    if (!this.stateService.isBrowser) {
      return;
    }
    const nav = document.getElementById('doc-nav-desktop');
    const parent = nav?.parentElement;
    if (!nav || !parent) {
      return;
    }
    const parentTop = parent.getBoundingClientRect().top;
    if (this.desktopDocsNavPosition === 'relative') {
      // hidden below the mobile width: there is no place to read
      if (!nav.offsetParent) {
        return;
      }
      this.docsNavOffset = nav.getBoundingClientRect().top - parentTop;
    }
    if (this.docsNavOffset === null) {
      return;
    }
    if (this.docsNavPinnedForWidth !== window.innerWidth) {
      this.docsNavPinnedTop = this.pinnedChrome() + 24 - 15;
      this.docsNavPinnedForWidth = window.innerWidth;
    }
    this.desktopDocsNavPosition = (parentTop + this.docsNavOffset < this.docsNavPinnedTop) ? 'fixed' : 'relative';
  }

  // the height of the chrome pinned at the top of the window: qbit.org's
  // header row, and the explorer section bar where it pins
  private pinnedChrome(): number {
    let pinned = 0;
    const headerRow = document.querySelector('.qbit-header .qbit-bar-wrap') as HTMLElement | null;
    if (headerRow) {
      pinned += headerRow.offsetHeight;
    }
    const subnav = document.querySelector('.qbit-subnav') as HTMLElement | null;
    if (subnav && window.getComputedStyle(subnav).position === 'sticky') {
      pinned += subnav.offsetHeight;
    }
    return pinned;
  }

  // where an anchored endpoint lands: under the pinned chrome, with the gap
  // the page always left
  private anchorOffset(): number {
    return this.pinnedChrome() + (( window.innerWidth <= 992 ) ? 40 : 16);
  }

  anchorLinkClick( e ) {
    const targetId = e.fragment;
    const vOffset = this.anchorOffset();
    window.scrollTo({
      top: document.getElementById( targetId ).offsetTop - vOffset
    });
    window.history.pushState({}, null, document.location.href.split('#')[0] + '#' + targetId);
    this.openEndpointContainer( targetId );
  }

  openEndpointContainer( targetId ) {
    let tabHeaderHeight = 0;
    if (document.getElementById( targetId + '-tab-header' )) {
      tabHeaderHeight = document.getElementById( targetId + '-tab-header' ).scrollHeight;
    }
    if( ( window.innerWidth <= 992 ) && ( ( this.whichTab === 'rest' ) || ( this.whichTab === 'faq' ) || ( this.whichTab === 'websocket' ) ) && targetId ) {
      const endpointContainerEl = document.querySelector<HTMLElement>( '#' + targetId );
      const endpointContentEl = document.querySelector<HTMLElement>( '#' + targetId + ' .endpoint-content' );
      const endPointContentElHeight = endpointContentEl.clientHeight;

      if( endpointContentEl.classList.contains( 'open' ) ) {
        endpointContainerEl.style.height = 'auto';
        endpointContentEl.style.top = '-10000px';
        endpointContentEl.style.opacity = '0';
        endpointContentEl.classList.remove( 'open' );
      } else {
        endpointContainerEl.style.height = endPointContentElHeight + tabHeaderHeight + 28 + 'px';
        endpointContentEl.style.top = tabHeaderHeight + 28 + 'px';
        endpointContentEl.style.opacity = '1';
        endpointContentEl.classList.add( 'open' );
      }
    }
  }

  wrapUrl(network: string, code: any, websocket: boolean = false) {

    let curlResponse = [];
    if (['', 'mainnet'].includes(network)){
      curlResponse = code.codeSampleMainnet.curl;
    }
    if (network === 'testnet') {
      curlResponse = code.codeSampleTestnet.curl;
    }
    if (network === 'testnet4') {
      curlResponse = code.codeSampleTestnet.curl;
    }
    if (network === 'signet') {
      curlResponse = code.codeSampleSignet.curl;
    }
    let curlNetwork = '';
    if (this.env.BASE_MODULE === 'mempool') {
      if (!['', 'mainnet'].includes(network)) {
        curlNetwork = `/${network}`;
      }
    }

    if (network === this.env.ROOT_NETWORK) {
      curlNetwork = '';
    }

    let text = code.codeTemplate.curl;
    for (let index = 0; index < curlResponse.length; index++) {
      const curlText = curlResponse[index];
      const indexNumber = index + 1;
      text = text.replace('%{' + indexNumber + '}', curlText);
    }

    return `${this.hostname}${curlNetwork}${text}`;
  }

  websocketUrl(network: string) {
    let curlNetwork = '';
    if (this.env.BASE_MODULE === 'mempool') {
      if (!['', 'mainnet'].includes(network)) {
        curlNetwork = `/${network}`;
      }
    }

    if (network === this.env.ROOT_NETWORK) {
      curlNetwork = '';
    }

    let wsHostname = this.hostname.replace('https://', 'wss://');
    wsHostname = wsHostname.replace('http://', 'ws://');
    return `${wsHostname}${curlNetwork}/api/v1/ws`;
  }

}
