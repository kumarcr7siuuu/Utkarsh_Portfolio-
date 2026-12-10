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
    id: 'kisaanyug',
    index: '01',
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
    id: 'trip-social',
    index: '02',
    title: 'Trip.Social',
    category: 'Mobile Application',
    year: '2023',
    client: 'Trip.Social Labs',
    industry: 'Travel, Social Media',
    info: 'Trip.Social reimagines collaborative trip planning as a visual journal. Friends pin curated spots onto live shared maps, split itineraries effortlessly, and turn raw travel moments into editorial photo stories.',
    themeBg: '#EFECE3',
    themeText: '#111111',
    coverImage: '/images/trip-social.jpg',
    coverAlt:
      'Hand holding smartphone displaying Trip.Social travel itinerary interface',
    gallery: [
      {
        id: 'trip-bento-1',
        layout: 'bento',
        cards: [
          {
            id: 'trip-c-1',
            eyebrow: '01 / ROUTE ENGINE',
            title: 'Live Collaborative Pins',
            subtitle: 'Multi-user itinerary sync with offline map tiles',
            accentBg: '#141412',
            accentText: '#F7F5F0',
            variant: 'screens',
          },
          {
            id: 'trip-c-2',
            eyebrow: '02 / EDITORIAL PALETTE',
            title: 'Warm Paper & Ink',
            subtitle: 'Crafted to let travel photography breathe',
            accentBg: '#1C1B18',
            accentText: '#F5F2EB',
            variant: 'palette',
          },
        ],
      },
      {
        id: 'trip-full-1',
        layout: 'full',
        cards: [
          {
            id: 'trip-full-card',
            eyebrow: '03 / STORY STREAM',
            title: 'Day-by-Day Visual Timelines',
            subtitle:
              'Swipeable transit cards, saved cafe reels, and shared expense settlements in one feed.',
            accentBg: '#11110F',
            accentText: '#F7F7F3',
            variant: 'telemetry',
          },
        ],
      },
      {
        id: 'trip-bento-2',
        layout: 'bento',
        cards: [
          {
            id: 'trip-c-3',
            eyebrow: '04 / MICRO-INTERACTIONS',
            title: 'Tactile Card Snap',
            subtitle: 'Spring-calibrated drag & reorder gestures',
            accentBg: '#191815',
            accentText: '#F5F5F0',
            variant: 'typography',
          },
          {
            id: 'trip-c-4',
            eyebrow: '05 / RETENTION',
            title: '4.9 App Store Rating',
            subtitle: '92k+ shared itineraries published in Year 1',
            accentBg: '#201F1A',
            accentText: '#FFFFFF',
            variant: 'metrics',
          },
        ],
      },
    ],
  },
  {
    id: 'splitpal',
    index: '03',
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
    id: 'rurik-ring',
    index: '04',
    title: 'Rurik Ring',
    category: 'Web Design',
    year: '2024',
    client: 'Rurik Wearables',
    industry: 'Wearable Tech, Wellness',
    info: 'Rurik Ring pairs aerospace titanium hardware with calm biometric storytelling. We designed a flagship launch platform spotlighting continuous HRV, sleep recovery, and thermal sensing through tactile WebGL-inspired scroll choreography.',
    themeBg: '#E7EAE5',
    themeText: '#111111',
    coverImage: '/images/rurik-ring.jpg',
    coverAlt:
      'Macro studio photograph of brushed dark titanium Rurik Ring smart wearable',
    gallery: [
      {
        id: 'rurik-bento-1',
        layout: 'bento',
        cards: [
          {
            id: 'rurik-c-1',
            eyebrow: '01 / BIOMETRIC ARCHITECTURE',
            title: 'Dual-LED PPG & NTC',
            subtitle: '24/7 resting heart rate & recovery readiness',
            accentBg: '#111311',
            accentText: '#EFF2ED',
            variant: 'hardware',
          },
          {
            id: 'rurik-c-2',
            eyebrow: '02 / MATERIAL FINISHES',
            title: 'Obsidian & Brushed Ti',
            subtitle: 'Grade-5 titanium with PVD stealth coating',
            accentBg: '#181B17',
            accentText: '#E7EAE5',
            variant: 'palette',
          },
        ],
      },
      {
        id: 'rurik-full-1',
        layout: 'full',
        cards: [
          {
            id: 'rurik-full-card',
            eyebrow: '03 / RECOVERY TELEMETRY',
            title: 'Circadian Rhythm & Strain Calibration',
            subtitle:
              'Minimalist readiness rings that translate raw sensor streams into clear daily guidance.',
            accentBg: '#0E100E',
            accentText: '#FFFFFF',
            variant: 'telemetry',
          },
        ],
      },
      {
        id: 'rurik-bento-2',
        layout: 'bento',
        cards: [
          {
            id: 'rurik-c-3',
            eyebrow: '04 / SIZING FLOW',
            title: 'Interactive Ring Sizer',
            subtitle: 'Zero-friction pre-order checkout & kit dispatch',
            accentBg: '#161916',
            accentText: '#F4F6F2',
            variant: 'screens',
          },
          {
            id: 'rurik-c-4',
            eyebrow: '05 / LAUNCH METRIC',
            title: 'Sold Out Batch 01',
            subtitle: '18,000 units reserved within 72 hours of drop',
            accentBg: '#1E221D',
            accentText: '#FFFFFF',
            variant: 'metrics',
          },
        ],
      },
    ],
  },
]
