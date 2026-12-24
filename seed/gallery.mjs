// 虚构示例相册。照片轮廓和纹理均为原创矢量，用于展示有内容时的软木板。
const scenes = [
  {
    caption: '示例 · 湖边',
    colors: ['#9aa99e', '#f1dfb2'],
    art: `<path d="M0 144 100 76l56 56 83-110 151 112 90-30v141H0z" fill="#6c7e77"/>
      <path d="m109 160 47-28 83-110 79 63-49-14-16 29-22-27-27 40z" fill="#e1e1cb"/>
      <path d="M0 208 99 151l53 28 76-50 121 43 85-45 46 25v78H0z" fill="#404f49"/>
      <path d="M0 220h480v140H0z" fill="#81938a"/>
      <path d="M0 247h480m-412 16h280m-125 17h257M43 302h310m-301 23h232m-94 16h245" stroke="#d3cfad" stroke-width="2" opacity=".57"/>
      <path d="m53 255 11-32 8 32m-42 9 16-42 11 42m58-14 13-48 13 48" fill="#485a4b" stroke="#485a4b"/>`,
  },
  {
    caption: '示例 · 早餐',
    colors: ['#a77e60', '#735042'],
    art: `<path d="M0 74h480M0 137h480M0 240h480M0 311h480" stroke="#523d31" stroke-width="2" opacity=".46"/>
      <ellipse cx="249" cy="184" rx="153" ry="127" fill="#423329" opacity=".36"/>
      <ellipse cx="241" cy="179" rx="145" ry="121" fill="#e7d9bb"/>
      <ellipse cx="241" cy="180" rx="114" ry="94" fill="#c9bda4" stroke="#fff0d3" stroke-width="4"/>
      <ellipse cx="237" cy="187" rx="82" ry="65" fill="#976137"/>
      <ellipse cx="238" cy="169" rx="81" ry="65" fill="#c48950" stroke="#e0a366" stroke-width="4"/>
      <ellipse cx="225" cy="152" rx="56" ry="39" fill="#d19a5f"/>
      <path d="m219 141 26-13 20 19-28 13z" fill="#f1cb77"/>
      <circle cx="205" cy="173" r="12" fill="#9a525b"/><circle cx="270" cy="172" r="13" fill="#704956"/>
      <circle cx="252" cy="189" r="9" fill="#895359"/><path d="M399 124v145m-12-145v44m22-44v44" stroke="#d8c6a4" stroke-width="8" stroke-linecap="round"/>`,
  },
  {
    caption: '示例 · 海边落日',
    colors: ['#c1806f', '#e7bd83'],
    art: `<circle cx="333" cy="137" r="53" fill="#f4d591"/>
      <path d="M0 190q145-8 269 0t211-2v172H0z" fill="#786d6d"/>
      <path d="M238 202h165m-125 11h118m-107 18h113m-90 14h48m-127 10h106m18 19h63m-137 13h85m34 24h58" stroke="#dfb289" stroke-width="3" opacity=".72"/>
      <path d="M0 310q95-65 252 19l61 31H0z" fill="#5b5650"/><path d="M0 302q78-32 151-9" stroke="#d4c8aa" stroke-width="3" fill="none"/>
      <path d="m64 77 10 3 12-5m12 17 10 3 10-4" stroke="#614d4e" stroke-width="2" fill="none"/>`,
  },
  {
    caption: '示例 · 林间路',
    colors: ['#829581', '#ded4a7'],
    art: `<path d="M0 198q81-78 149-63 39 10 78-39 36 37 97 24 83-15 156 57v183H0z" fill="#687b57"/>
      <path d="M269 147q-26 64-24 103 1 19 111 110H138q33-74 49-102l69-111z" fill="#bdb094"/>
      <path d="M0 0h41l25 298-66 16zm70 0h24l19 243-38 28zm330 0h27l-7 287-38-17zm52 0h28v327l-43-21z" fill="#4e5041"/>
      <path d="M0 0h160L89 44l58 21-84 33 39 20L0 151zm480 0H319l76 44-43 22 78 37-39 17 89 36z" fill="#485b49"/>
      <path d="M16 343q23-12 60-22m275 20 44-13m-255-26 39-13m112 12 47-12" stroke="#a58d5d" stroke-width="3" opacity=".68"/>`,
  },
  {
    caption: '示例 · 午后杯子',
    colors: ['#cbb398', '#827a68'],
    art: `<path d="M0 0h183L0 281zm207 0h30L0 327v-15z" fill="#ebd8aa" opacity=".34"/>
      <path d="M0 270q232-29 480-19v109H0z" fill="#8e6249"/>
      <path d="M5 294h475M0 318h480m-480 27h480" stroke="#634837" stroke-width="2" opacity=".6"/>
      <ellipse cx="235" cy="301" rx="142" ry="33" fill="#574939" opacity=".42"/>
      <ellipse cx="225" cy="288" rx="134" ry="27" fill="#d9c9ac"/>
      <path d="M154 153h138l-19 115q-46 42-99 0z" fill="#748682" stroke="#485c58" stroke-width="3"/>
      <path d="M291 178q82-27 74 35-8 37-82 30" fill="none" stroke="#83948a" stroke-width="16"/>
      <ellipse cx="222" cy="154" rx="69" ry="23" fill="#c0c1a5"/><ellipse cx="222" cy="153" rx="59" ry="17" fill="#563b2c"/>
      <path d="M191 151q25-11 61 0-20 20-47 9" fill="none" stroke="#d6a878" stroke-width="4"/>`,
  },
  {
    caption: '示例 · 窗边的猫',
    colors: ['#a0ada7', '#e4cfad'],
    art: `<path d="M42 0h386v258H42z" fill="#c4d0c1"/><path d="M46 147q88-75 183-15t197-12v143H46z" fill="#9da38a"/>
      <path d="M42 0v261m193-261v261M428 0v261M42 94h386" stroke="#e9dcc0" stroke-width="15"/>
      <path d="M0 252h480v108H0z" fill="#9b7c63"/>
      <path d="M0 257h480m0 74H0" stroke="#b79775" stroke-width="4"/>
      <path d="M160 287q-33-53 1-82l-5-52 39 30 53-4 34-31-2 62q18 39-14 77l-19 14h-73z" fill="#766657" stroke="#605244" stroke-width="3"/>
      <path d="M185 186q-11-12-20-12l5 31m88-19q13-14 15-14v29" fill="#bb8c79"/>
      <path d="M172 230q14 9 28-2m35 0q12 12 25 4m-56 23 16 4 14-5m-7 37q27 7 72-5 47-14 59 10" fill="none" stroke="#4f4439" stroke-width="6" stroke-linecap="round"/>`,
  },
  {
    caption: '示例 · 阳台植物',
    colors: ['#acb7a0', '#e2d0a8'],
    art: `<path d="M0 0h135L0 220zm172 0h45L0 286v-36z" fill="#f3e5b5" opacity=".43"/>
      <path d="M0 277h480v83H0z" fill="#ad8867"/>
      <ellipse cx="240" cy="306" rx="106" ry="21" fill="#584b3a" opacity=".42"/>
      <path d="M151 211h176l-26 103q-63 34-123 0z" fill="#b97959" stroke="#88583f" stroke-width="4"/>
      <ellipse cx="239" cy="209" rx="88" ry="22" fill="#865f48" stroke="#cb9472" stroke-width="8"/>
      <path d="M240 218Q216 90 136 53m104 165q18-140 99-182m-99 182q36-76 118-91m-118 91q-57-66-120-56" stroke="#58694d" stroke-width="7" fill="none"/>
      <path d="M205 122q-71 1-87-83 71 15 87 83zm60-10q7-75 89-88-20 76-89 88zm12 37q35-54 107-42-54 59-107 42zm-78 22q-53 31-99-18 59-21 99 18z" fill="#617957" stroke="#4e6d4d" stroke-width="4"/>
      <path d="M138 63 208 129m125-81-66 65m85 8-77 34m-141 5 73 13" stroke="#9aa17f" stroke-width="2" fill="none"/>`,
  },
];

/** 把虚构风景转成与用户上传照片相同的列表数据。 */
export function seedGallery(now, author) {
  return scenes.map(({ caption, colors, art }, index) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360">
      <defs><linearGradient id="tone" x2="0" y2="1"><stop stop-color="${colors[0]}"/><stop offset="1" stop-color="${colors[1]}"/></linearGradient>
      <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".69" numOctaves="3" seed="${index + 5}"/></filter></defs>
      <rect width="480" height="360" fill="url(#tone)"/>${art}<rect width="480" height="360" filter="url(#grain)" opacity=".13" style="mix-blend-mode:multiply"/></svg>`;
    return {
      id: `seed-photo-${index + 1}`, url: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg),
      caption, ...author, createdAt: now - (index + 1) * 86400e3, seed: true,
    };
  });
}
