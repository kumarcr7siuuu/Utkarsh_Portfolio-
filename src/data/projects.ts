export interface PaletteSwatch {
  name: string
  hex: string
  bg: string
  text: string
}

export interface GalleryItem {
  id: string
  layout: 'bento' | 'full'
  cards: {
    id: string
    eyebrow: string
    title: string
    subtitle?: string
    accentBg: string
    accentText: string
    image?: string
    imageAlt?: string
    imageClassName?: string
    aspect?: 'square' | 'portrait' | 'landscape'
    swatches?: PaletteSwatch[]
    variant?:
      | 'telemetry'
      | 'palette'
      | 'screens'
      | 'typography'
      | 'metrics'
      | 'hardware'
  }[]
}

export interface PortfolioProject {
  id: string
  index: string
  title: string
  category: string
  year: string
  client: string
  industry: string
  info: string
  themeBg: string
  themeText: string
  coverImage: string
  coverAlt: string
  gallery: GalleryItem[]
}

export const PORTFOLIO_PROJECTS: PortfolioProject[] = [
  {
    id: 'splitpal',
    index: '01',
    title: 'Splitpal',
    category: 'Mobile Application',
    year: '2025',
    client: 'Splitpal',
    industry: 'Fintech, Social Payments',
    info: 'Splitpal makes group expenses effortless across trips, shared rent, and everyday outings. Combining conversational payment threads, instant QR & bank settlements, and real-time group ledgers inside a calm monochrome interface.',
    themeBg: '#EAEAE6',
    themeText: '#111111',
    coverImage: '/images/splitpal/cover.jpg',
    coverAlt: 'Splitpal dark monochrome wave brand identity poster',
    gallery: [
      {
        id: 'splitpal-bento-system',
        layout: 'bento',
        cards: [
          {
            id: 'splitpal-palette',
            eyebrow: '01 / COLOR SYSTEM',
            title: 'Monochrome Tokens',
            accentBg: '#0E0E0E',
            accentText: '#FFFFFF',
            variant: 'palette',
            swatches: [
              {
                name: 'BLACK',
                hex: '#0E0E0E',
                bg: '#121212',
                text: '#FFFFFF',
              },
              {
                name: 'DARK GRAY',
                hex: '#1F1F1F',
                bg: '#1F1F1F',
                text: '#FFFFFF',
              },
              {
                name: 'LIGHT GRAY',
                hex: '#E2E2E2',
                bg: '#E2E2E2',
                text: '#141414',
              },
            ],
          },
          {
            id: 'splitpal-typography',
            eyebrow: '02 / TYPOGRAPHY',
            title: 'SF Pro Display',
            subtitle: 'SF PRO DISPLAY TYPOGRAPHY',
            accentBg: '#161616',
            accentText: '#FFFFFF',
            variant: 'typography',
          },
        ],
      },
      {
        id: 'splitpal-bento-phones',
        layout: 'bento',
        cards: [
          {
            id: 'splitpal-c-1',
            eyebrow: '01 / HOME DASHBOARD',
            title: 'Groups, Quick Actions & Ledgers',
            accentBg: '#0E0E0E',
            accentText: '#F5F5F3',
            aspect: 'square',
            image: '/images/splitpal/iphone-18-pro.jpg',
            imageAlt:
              'Splitpal iOS home dashboard showing Udaipur Trip balance, quick actions, and groups on dark stone backdrop',
          },
          {
            id: 'splitpal-c-2',
            eyebrow: '02 / FLOATING WIDGET',
            title: 'Live Trip Payment Card',
            accentBg: '#161616',
            accentText: '#F5F5F3',
            aspect: 'square',
            image: '/images/splitpal/mockup-extra-3.jpg',
            imageAlt:
              'Splitpal floating Udaipur Trip payment widget over dreamy motion-blur botanical backdrop',
          },
        ],
      },
      {
        id: 'splitpal-full-1',
        layout: 'full',
        cards: [
          {
            id: 'splitpal-c-3',
            eyebrow: '03 / BRAND PRESENCE',
            title: 'Architectural Identity & Out-of-Home',
            accentBg: '#0C0C0C',
            accentText: '#FFFFFF',
            aspect: 'landscape',
            image: '/images/splitpal/building-wall.jpg',
            imageAlt:
              'Splitpal dark wave billboard branding displayed on a modern architectural building facade',
          },
        ],
      },
      {
        id: 'splitpal-bento-flows',
        layout: 'bento',
        cards: [
          {
            id: 'splitpal-c-4',
            eyebrow: '04 / EXPENSE LEDGER',
            title: 'Add Expenses & Split Balances',
            accentBg: '#141414',
            accentText: '#F5F5F3',
            aspect: 'portrait',
            image: '/images/splitpal/mockup-extra-1.jpg',
            imageAlt:
              'Close-up iPhone view of Splitpal Udaipur Trip expense ledger with member balances',
          },
          {
            id: 'splitpal-c-5',
            eyebrow: '05 / CONVERSATIONAL PAY',
            title: 'In-Thread Settlement',
            accentBg: '#181818',
            accentText: '#F5F5F3',
            aspect: 'portrait',
            image: '/images/splitpal/mockup-extra-2.jpg',
            imageAlt:
              'Hand holding iPhone showing Splitpal Udaipur Trip chat payments and pay dues button',
          },
        ],
      },
      {
        id: 'splitpal-full-2',
        layout: 'full',
        cards: [
          {
            id: 'splitpal-c-6',
            eyebrow: '06 / STUDIO HANDOFF',
            title: 'Minimalist Conversational Flow',
            accentBg: '#141414',
            accentText: '#FFFFFF',
            aspect: 'landscape',
            image: '/images/splitpal/iphone-air.jpg',
            imageAlt:
              'Studio hand holding iPhone displaying Splitpal Udaipur Trip conversational expense chat screen',
          },
        ],
      },
      {
        id: 'splitpal-full-3',
        layout: 'full',
        cards: [
          {
            id: 'splitpal-c-7',
            eyebrow: '07 / ENVIRONMENTAL GRAPHICS',
            title: 'Street-Level Campaign System',
            accentBg: '#101010',
            accentText: '#FFFFFF',
            aspect: 'landscape',
            image: '/images/splitpal/construction-banner.jpg',
            imageAlt:
              'Splitpal dark wave brand banner mounted on an outdoor urban fence',
          },
        ],
      },
    ],
  },
  {
    id: 'kisaanyug',
    index: '02',
    title: 'KisaanYug',
    category: 'Mobile Application',
    year: '2025',
    client: 'KisaanYug',
    industry: 'Agritech, Rural Commerce',
    info: 'KisaanYug is a bilingual mobile companion built for modern Indian farmers. Designed for effortless clarity in Hindi and English, it unifies crop advisory, mandi price tracking, and direct farm-input ordering inside an accessible, sun-legible interface.',
    themeBg: '#E6F2EA',
    themeText: '#111111',
    coverImage: '/images/kisaanyug/splash.jpg',
    coverAlt:
      'KisaanYug emerald and lime gradient splash screen featuring the KisaanYug wordmark',
    gallery: [
      {
        id: 'kisaanyug-bento-system',
        layout: 'bento',
        cards: [
          {
            id: 'kisaanyug-palette',
            eyebrow: '01 / COLOR SYSTEM',
            title: 'Agritech Tokens',
            accentBg: '#12291C',
            accentText: '#FFFFFF',
            variant: 'palette',
            swatches: [
              {
                name: 'EMERALD',
                hex: '#189C4B',
                bg: '#166534',
                text: '#FFFFFF',
              },
              {
                name: 'LEAF LIME',
                hex: '#79C942',
                bg: '#22C55E',
                text: '#0F1A12',
              },
              {
                name: 'SKY ACTION',
                hex: '#2F80ED',
                bg: '#2F80ED',
                text: '#FFFFFF',
              },
            ],
          },
          {
            id: 'kisaanyug-typography',
            eyebrow: '02 / TYPOGRAPHY',
            title: 'KisaanYug',
            subtitle: 'BILINGUAL TYPE SYSTEM',
            accentBg: '#161616',
            accentText: '#FFFFFF',
            variant: 'typography',
          },
        ],
      },
      {
        id: 'kisaanyug-full-phone',
        layout: 'full',
        cards: [
          {
            id: 'kisaanyug-c-1',
            eyebrow: '03 / BILINGUAL ONBOARDING',
            title: 'Hindi & English Language Selection',
            accentBg: '#050505',
            accentText: '#FFFFFF',
            aspect: 'landscape',
            image: '/images/kisaanyug/nothing-phone.jpg',
            imageAlt:
              'Nothing Phone 1 mockup showing KisaanYug Hindi and English language selector screen alongside the Glyph rear hardware view',
          },
        ],
      },
      {
        id: 'kisaanyug-full-billboard',
        layout: 'full',
        cards: [
          {
            id: 'kisaanyug-c-2',
            eyebrow: '04 / OUT-OF-HOME CAMPAIGN',
            title: 'Street-Level Brand Presence',
            accentBg: '#0E120E',
            accentText: '#FFFFFF',
            aspect: 'landscape',
            image: '/images/kisaanyug/billboards.jpg',
            imageAlt:
              'Sunlit outdoor street billboard showcasing the KisaanYug green gradient brand identity',
          },
        ],
      },
    ],
  },
  {
    id: 'e-khata',
    index: '03',
    title: 'e Khata',
    category: 'Mobile Application',
    year: '2025',
    client: 'e Khata',
    industry: 'Fintech, Bookkeeping',
    info: 'e Khata is a bilingual digital ledger and credit-book app engineered for Indian shopkeepers and small businesses. Combining frosted dark-mode telemetry, instant customer credit tracking, and one-tap payment reminders in Hindi and English.',
    themeBg: '#E4ECEB',
    themeText: '#111111',
    coverImage: '/images/ekhata/cover.jpg',
    coverAlt:
      'e Khata frosted dark teal and midnight gradient poster featuring the bilingual ई-Khata wordmark',
    gallery: [
      {
        id: 'ekhata-bento-system',
        layout: 'bento',
        cards: [
          {
            id: 'ekhata-palette',
            eyebrow: '01 / COLOR SYSTEM',
            title: 'Ledger Tokens',
            accentBg: '#064E46',
            accentText: '#FFFFFF',
            variant: 'palette',
            swatches: [
              {
                name: 'DEEP TEAL',
                hex: '#064E46',
                bg: '#064E46',
                text: '#FFFFFF',
              },
              {
                name: 'MIDNIGHT',
                hex: '#080E26',
                bg: '#0B132B',
                text: '#FFFFFF',
              },
              {
                name: 'FROSTED WHITE',
                hex: '#F2F5F4',
                bg: '#E8EEEC',
                text: '#111111',
              },
            ],
          },
          {
            id: 'ekhata-typography',
            eyebrow: '02 / TYPOGRAPHY',
            title: 'e Khata',
            subtitle: 'DEVANAGARI & LATIN TYPE',
            accentBg: '#0B132B',
            accentText: '#FFFFFF',
            variant: 'typography',
          },
        ],
      },
      {
        id: 'ekhata-bento-screens',
        layout: 'bento',
        cards: [
          {
            id: 'ekhata-c-shop-list',
            eyebrow: '03 / CUSTOMER LEDGER',
            title: 'Shop Dues & Voice Entry Bar',
            accentBg: '#091512',
            accentText: '#FFFFFF',
            aspect: 'portrait',
            image: '/images/ekhata/shop-ledger.jpg',
            imageClassName:
              'origin-[20%_20%] scale-[1.18] group-hover:scale-[1.21]',
            imageAlt:
              'Hand holding smartphone displaying e Khata Shop customer ledger list with search, filter, sort, and voice entry mic',
          },
          {
            id: 'ekhata-c-tx-detail',
            eyebrow: '04 / CREDIT & INTEREST',
            title: 'Gave, Receive & Interest Breakdown',
            accentBg: '#0B1714',
            accentText: '#FFFFFF',
            aspect: 'portrait',
            image: '/images/ekhata/transaction-detail.jpg',
            imageClassName:
              'origin-[20%_20%] scale-[1.18] group-hover:scale-[1.21]',
            imageAlt:
              'Close-up smartphone view of e Khata Rajeev Jadugar transaction screen showing 8000 Gave, 8125 to Receive, 2.5% interest, and bill attachment',
          },
        ],
      },
      {
        id: 'ekhata-full-widget',
        layout: 'full',
        cards: [
          {
            id: 'ekhata-c-tx-widget',
            eyebrow: '05 / FLOATING TRANSACTION CARD',
            title: 'Shop · Transaction Quick Summary',
            accentBg: '#0E1916',
            accentText: '#FFFFFF',
            aspect: 'portrait',
            image: '/images/ekhata/transaction-widget.jpg',
            imageClassName:
              'origin-[20%_20%] scale-[1.18] group-hover:scale-[1.21]',
            imageAlt:
              'Floating e Khata Shop Transaction glass card over botanical motion-blur backdrop showing Rajeev Jadugar credit balance',
          },
        ],
      },
      {
        id: 'ekhata-full-garage',
        layout: 'full',
        cards: [
          {
            id: 'ekhata-c-1',
            eyebrow: '06 / ARCHITECTURAL DISPLAY',
            title: 'Large-Format Shutter Identity',
            accentBg: '#121414',
            accentText: '#FFFFFF',
            aspect: 'landscape',
            image: '/images/ekhata/garage-banner.jpg',
            imageAlt:
              'Minimalist white concrete storefront garage shutter displaying the e Khata frosted teal and navy brand graphic',
          },
        ],
      },
      {
        id: 'ekhata-full-lightbox',
        layout: 'full',
        cards: [
          {
            id: 'ekhata-c-2',
            eyebrow: '07 / ENVIRONMENTAL SIGNAGE',
            title: 'Illuminated Lightbox Sign',
            accentBg: '#141616',
            accentText: '#FFFFFF',
            aspect: 'landscape',
            image: '/images/ekhata/lightbox-sign.jpg',
            imageAlt:
              'Square wall-mounted illuminated lightbox sign featuring the e Khata gradient brand identity on concrete facade',
          },
        ],
      },
    ],
  },
]
