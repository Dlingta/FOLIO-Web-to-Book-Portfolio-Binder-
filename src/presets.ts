import { BookDocument, DEFAULT_BINDING_SETTINGS, PrintOnlyPage, createId } from './types';
import archPavilionDarkImg from './assets/images/arch_pavilion_dark_1796046043089.jpg';
import archLightGalleryImg from './assets/images/arch_light_gallery_1796046044627.jpg';
import archVerticalCourtyardImg from './assets/images/arch_vertical_courtyard_1796046044552.jpg';
import labTactileDeviceImg from './assets/images/lab_tactile_device_1796046046828.jpg';

/**
 * Single optional sample capture snapshot strictly for previewing how a real captured
 * multi-section website (with its own per-section colors & typography) binds into a PDF book.
 * No "dark theme preset" or "light theme preset" switcher exists.
 */
export function createSampleCapturedBook(): BookDocument {
  return {
    id: 'sample-captured-site',
    versionName: '演示抓取快照 · 原站样式直出示例',
    sourceLabel: '演示抓取快照（可在上方导入你的真实网站替换）',
    coverVisible: true,
    aboutVisible: true,
    tocVisible: true,
    colophonVisible: true,
    printOnlyPages: [],
    bindingSettings: { ...DEFAULT_BINDING_SETTINGS },
    snapshot: {
      schemaVersion: '1.0',
      capturedAt: new Date().toISOString(),
      url: 'https://your-portfolio.github.io',
      pageType: 'mixed',
      siteTitle: '林默空间与器物档案',
      siteSubtitle: 'Spatial Architecture, Tactile Objects & Moving Image — Captured Directly From Live Web',
      authorName: '林默 / Lin Mo',
      authorRole: '跨媒介空间与产品创作者',
      designDNA: {
        bgColor: '#F7F6F2',
        surfaceColor: '#FFFFFF',
        textColor: '#1A1917',
        mutedColor: '#6A6760',
        accentColor: '#C8532B',
        borderColor: 'rgba(26, 25, 23, 0.11)',
        fontFamily: '"Noto Serif SC", "Cormorant Garamond", serif',
        bodyFontFamily: '"Noto Sans SC", "Plus Jakarta Sans", sans-serif',
        fontStylesheets: [],
        borderRadius: 6,
        cardShadow: 'none',
        typography: {
          headingSizePx: 38,
          headingWeight: '600',
          headingLineHeight: 1.2,
          headingLetterSpacing: '-0.02em',
          bodySizePx: 14,
          bodyWeight: '400',
          bodyLineHeight: 1.78,
          textAlign: 'left',
        },
        themeMode: 'light',
      },
      coverImage: {
        id: 'sample-cover',
        type: 'image',
        src: archPavilionDarkImg,
        alt: '原站首页主视觉图版',
        aspectRatio: 1.778,
        naturalWidth: 1920,
        naturalHeight: 1080,
        borderRadius: 6,
        isHero: true,
      },
      about: {
        heading: '关于与实践方法',
        subheading: 'About & Practice',
        paragraphs: [
          '这份演示快照展示了 FOLIO 如何直接复制原网站的真实视觉规则：页面底色、字色、字体、圆角与分块排版均严格跟随原网页，不强行套用任何深色或浅色模板。',
          '若原网页内部不同区块原本就拥有不同的底色（例如某个影像作品区本身为深炭黑底，而硬件实验区为浅纸白底），FOLIO 会逐块完整保留，仅对不适合 PDF 阅读的悬浮导航、跨页腰斩、竖图孤立与视频动效做克制修复。',
        ],
        highlights: [
          { label: '原站样式继承', value: '逐区块复制底色 / 字体 / 行高 / 圆角' },
          { label: '仅限 PDF 微创', value: '剔除悬浮导航 · 防跨页腰斩 · 视频静帧回链' },
        ],
      },
      chapters: [
        {
          id: 'ch-sample-1',
          titleZh: '收录作品档案',
          titleEn: 'Captured Works',
          statement: '下列两个项目演示了同一网站中不同区块各自保留原始底色与圆角语言的真实效果。',
          visible: true,
        },
      ],
      projects: [
        {
          id: 'proj-sample-1',
          chapterId: 'ch-sample-1',
          title: '镜湖黑木亭（原区块深底直出）',
          subtitle: 'Obsidian Lake Pavilion',
          year: '2025',
          role: '空间与照明设计',
          scale: '320 m² · 浙江安吉',
          tags: ['保留原区块深底', '保留原站直角语言'],
          summary:
            '此区块在原网页中采用深炭黑背景与极小圆角（2px）展示建筑夜景，FOLIO 直接复制了该区块的真实底色、字色与比例，未将其强行漂白或改写为统一皮肤。',
          paragraphs: [
            '两张竖向及横向影像依据原比例自然排布，并自动启用防跨页腰斩保护。',
          ],
          sectionStyle: {
            bgColor: '#0E0E10',
            surfaceColor: '#17171A',
            textColor: '#EFECE6',
            mutedColor: '#9C9A93',
            accentColor: '#C9A26B',
            borderColor: 'rgba(239, 236, 230, 0.14)',
            borderRadius: 2,
            textAlign: 'left',
            originalLayoutHint: 'split-media-right',
          },
          media: [
            {
              id: 'm-s1-1',
              type: 'image',
              src: archPavilionDarkImg,
              alt: '镜湖黑木亭暮色实景',
              caption: 'Fig 01. 原网页区块深色底直出效果',
              aspectRatio: 1.778,
              naturalWidth: 1920,
              naturalHeight: 1080,
              borderRadius: 2,
              isHero: true,
            },
            {
              id: 'm-s1-2',
              type: 'image',
              src: archVerticalCourtyardImg,
              alt: '玄武岩窄院竖向切片',
              caption: 'Fig 02. 自动保留原图纵横比',
              aspectRatio: 0.75,
              naturalWidth: 1200,
              naturalHeight: 1600,
              borderRadius: 2,
            },
            {
              id: 'm-s1-3',
              type: 'image',
              src: archLightGalleryImg,
              alt: '室内天光展厅',
              caption: 'Fig 03. 超出单页容量自动顺延至图版续页（防裁切）',
              aspectRatio: 1.333,
              naturalWidth: 1600,
              naturalHeight: 1200,
              borderRadius: 2,
            },
          ],
          sourceUrl: 'https://your-portfolio.github.io/works/pavilion',
          visible: true,
          layoutMode: 'original-flow',
        },
        {
          id: 'proj-sample-2',
          chapterId: 'ch-sample-1',
          title: 'DIAL-01 触觉旋钮（原区块浅底圆角直出）',
          subtitle: 'Haptic Rotary Controller',
          year: '2026',
          role: '硬件原型与交互开发',
          scale: '开源硬件原型',
          tags: ['保留原区块浅底', '保留 14px 圆角', '视频静帧回链'],
          summary:
            '此区块在原网页中为暖白底与 14px 圆角卡片，并内嵌交互演示视频。转为 PDF 时完整保留浅底与圆角，仅将视频定格为清晰静帧并在底部生成可点击的原站回链。',
          paragraphs: [],
          sectionStyle: {
            bgColor: '#FAF9F5',
            surfaceColor: '#FFFFFF',
            textColor: '#1C1B18',
            mutedColor: '#6D6A62',
            accentColor: '#C8532B',
            borderColor: 'rgba(28, 27, 24, 0.10)',
            borderRadius: 14,
            textAlign: 'left',
            originalLayoutHint: 'split-media-right',
          },
          media: [
            {
              id: 'm-s2-1',
              type: 'video',
              src: 'https://your-portfolio.github.io/works/dial-01',
              posterSrc: labTactileDeviceImg,
              alt: 'DIAL-01 力反馈阻尼演示定格帧',
              caption: 'Motion Still · 视频自动转为清晰定格帧并附带原站链接',
              aspectRatio: 1.778,
              naturalWidth: 1920,
              naturalHeight: 1080,
              borderRadius: 14,
              timestamp: '00:38 / 01:54',
              sourceUrl: 'https://your-portfolio.github.io/works/dial-01',
              isHero: true,
            },
          ],
          sourceUrl: 'https://your-portfolio.github.io/works/dial-01',
          visible: true,
          layoutMode: 'original-flow',
        },
      ],
      colophon: {
        email: 'hello@your-portfolio.example.com',
        website: 'https://your-portfolio.github.io',
        location: 'Shanghai',
        socials: [{ label: 'GitHub', value: 'github.com/your-handle' }],
        note: '本出版物完整沿用原网站色彩、字体与排版规则，仅针对纸质/PDF 分页与动态媒体做了必要适配。',
      },
      printAdjustments: [
        '已剔除 2 个不适合 PDF 的固定悬浮导航/回到顶部按钮',
        '已触发全部滚动入场动效与懒加载图片至最终静态',
        '已将 1 处视频转为定格静帧并保留原站可点击回链',
        '已为全部图版启用防跨页腰斩（break-inside: avoid）',
      ],
    },
  };
}

export function createPrintOnlyTemplate(kind: 'cv' | 'cover-letter'): PrintOnlyPage {
  if (kind === 'cv') {
    return {
      id: createId('print'),
      kind: 'cv',
      title: '个人履历 · Curriculum Vitae',
      subtitle: '纸面投递专属补充页（沿用原站字体与配色）',
      body: '专注于跨媒介空间叙事、数字产品原型与独立出版物视觉系统，具备从概念推演到工程落地的全链路交付能力。',
      insertAfter: 'end',
      visible: true,
      sections: [
        {
          heading: '工作与实践经历 · Experience',
          items: [
            {
              period: '2024 — 至今',
              title: '独立工作室主理人 / 创意技术总监',
              detail: '主导空间装置、互动硬件原型与品牌数字体验项目，累计交付 10+ 商业及美术馆委托作品。',
            },
            {
              period: '2021 — 2024',
              title: '资深交互与视觉设计师 · Studio Forma',
              detail: '负责核心产品设计系统与前端动效工程，推动设计语言在 Web 与物理终端间的一致落地。',
            },
          ],
        },
        {
          heading: '教育与展览 · Education & Exhibitions',
          items: [
            {
              period: '2019 — 2021',
              title: '设计艺术硕士 · 信息与空间体验方向',
              detail: '毕业作品获年度最佳跨媒介叙事提名，并受邀参展年度设计周。',
            },
          ],
        },
      ],
    };
  }

  return {
    id: createId('print'),
    kind: 'cover-letter',
    title: '致审阅人的一封信',
    subtitle: 'Statement of Purpose · Tailored Submission Note',
    recipient: '致 评审委员会 / 招聘团队：',
    body: '感谢您抽出时间审阅这份为本次投递专门编排的作品集。这份 PDF 版本完整保留了我个人网站的原始配色、字体与视觉语言，同时针对纸面线性阅读重新梳理了目录与章节结构。\n\n书中所有动态装置与交互原型均保留了清晰画面定格，并附上直达线上原件的链接与封底二维码，期待与您进一步交流。',
    insertAfter: 'about',
    visible: true,
  };
}
