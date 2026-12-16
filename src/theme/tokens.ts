// Little Lights design tokens (final). Generated from tokens.json. Light mode only.
// Units are points (dp). The PNGs are 390 x 844 pt at 2x.
import { Platform, ViewStyle } from 'react-native';

const raw = {
  "$meta": {
    "version": "final-1",
    "unit": "pt (1 CSS px in the reference files = 1 pt)",
    "designCanvas": {
      "width": 390,
      "height": 844,
      "pngScale": 2
    },
    "mode": "light only"
  },
  "parent": {
    "color": {
      "bg": "#F5F2EC",
      "bone": "#F1EEE6",
      "surface": "#FFFFFF",
      "surface2": "#F0ECE4",
      "sunken": "#EBE6DC",
      "border": "#E7E1D6",
      "border2": "#D6CEC0",
      "ink": "#1B1815",
      "ink2": "#5C554C",
      "ink3": "#736B60",
      "accent": "#B4532C",
      "accentDeep": "#9A4624",
      "accentSoft": "#F7E7DD",
      "gold": "#F5C66B",
      "goldSoft": "#FCF1D9",
      "goldInk": "#7E520C",
      "success": "#2A6F4D",
      "successSoft": "#E2F0E7",
      "danger": "#C2412D",
      "dangerSoft": "#FBE5E0",
      "dangerInk": "#A3321F",
      "addRow": "#FBE5D6",
      "addRowTitle": "#6E2F12",
      "addRowSub": "#8F5E45",
      "addRowChip": "#8E3F1C",
      "keyboard": "#D2D5DB",
      "avatarInitialsBg": "#ECE8F5",
      "avatarInitialsInk": "#4E419C",
      "avatarFill": "#EFE7DA",
      "primary": "#1B1815",
      "onPrimary": "#FFFFFF",
      "track": "#E4DED2",
      "tile": "#F3EEE5",
      "mint": "#8FE3C3",
      "sky": "#8CC8F0",
      "pink": "#EE8FB0",
      "overlay": "rgba(27,24,21,0.40)",
      "tabActivePill": "#F8E9DD",
      "tabInactive": "#8A8276",
      "segTrack": "#EAE5DB",
      "toast": "#1B1815"
    },
    "tile": {
      "peach": "#FBE9DC",
      "sage": "#E7EFE2",
      "butter": "#FCF1D9",
      "sky": "#E5EEF6",
      "lilac": "#ECE8F5",
      "blush": "#F8E6E9",
      "paper": "#F3EADC",
      "radiusRatio": 0.3,
      "iconFill": "86-92% of tile"
    },
    "pill": {
      "ok": {
        "bg": "#E2F0E7",
        "fg": "#2A6F4D"
      },
      "accent": {
        "bg": "#FBE9DC",
        "fg": "#9A4624"
      },
      "warn": {
        "bg": "#FCF0D2",
        "fg": "#83560A"
      },
      "sky": {
        "bg": "#E2EEF8",
        "fg": "#285A86"
      },
      "lilac": {
        "bg": "#ECE8F7",
        "fg": "#4E419C"
      },
      "red": {
        "bg": "#FBE3DE",
        "fg": "#A3321F"
      },
      "grey": {
        "bg": "#EFEBE3",
        "fg": "#5C554C"
      }
    },
    "duoTone": {
      "peach": [
        "#FCEBDF",
        "#FFF6EF",
        "#F2B48C",
        "#A9481F"
      ],
      "sage": [
        "#E4EEE0",
        "#F3F8F1",
        "#A6C69C",
        "#36643F"
      ],
      "sky": [
        "#E2EEF8",
        "#F2F8FD",
        "#9CC2E4",
        "#285A86"
      ],
      "butter": [
        "#FCF0D2",
        "#FFF9EA",
        "#F2C460",
        "#83560A"
      ],
      "blush": [
        "#F9E4E8",
        "#FDF3F5",
        "#EAA0B0",
        "#953750"
      ],
      "lilac": [
        "#ECE8F7",
        "#F7F5FC",
        "#B8ADE2",
        "#4E419C"
      ],
      "stone": [
        "#EFEBE3",
        "#F8F6F1",
        "#D3CABA",
        "#453E36"
      ],
      "red": [
        "#FBE3DE",
        "#FEF2EF",
        "#EE9F8E",
        "#A3321F"
      ],
      "_order": "[tileBg, tileHighlight, glyphMid(duotone fill), glyphDeep(stroke)]"
    },
    "calendarDot": {
      "lessons": "#E9A93A",
      "routines": "#6E9B78",
      "visits": "#B4532C"
    },
    "gradient": {
      "authPaper": {
        "angle": 180,
        "stops": [
          [
            "#F6E2C2",
            0
          ],
          [
            "#F7E6CB",
            200
          ],
          [
            "#F6EEE2",
            420
          ],
          [
            "#F5F2EC",
            700
          ]
        ],
        "stopUnit": "pt from top"
      },
      "goldAdd": {
        "type": "radial",
        "stops": [
          "#FFE6A8",
          "#F6C866",
          "#E7AC45"
        ]
      },
      "ribbon": [
        "#8FE3C3",
        "#8CC8F0",
        "#EE8FB0",
        "#F5C66B"
      ]
    },
    "font": {
      "sans": "Geist",
      "serifItalic": "InstrumentSerif-Italic"
    },
    "type": {
      "display": {
        "size": 32,
        "line": 38,
        "weight": "600",
        "tracking": -1.1
      },
      "title": {
        "size": 30,
        "line": 36,
        "weight": "600",
        "tracking": -1
      },
      "titleM": {
        "size": 26,
        "line": 32,
        "weight": "600",
        "tracking": -0.8
      },
      "h3": {
        "size": 18,
        "line": 24,
        "weight": "600",
        "tracking": -0.4
      },
      "body": {
        "size": 16,
        "line": 24,
        "weight": "400",
        "tracking": -0.1,
        "color": "ink2"
      },
      "onbSub": {
        "size": 16,
        "line": 23,
        "weight": "400",
        "color": "ink2"
      },
      "t1": {
        "size": 15,
        "line": 20,
        "weight": "600",
        "tracking": -0.2
      },
      "t2": {
        "size": 13,
        "line": 17,
        "weight": "400",
        "color": "ink3"
      },
      "small": {
        "size": 13,
        "line": 18,
        "weight": "400",
        "color": "ink3"
      },
      "label": {
        "size": 13,
        "line": 18,
        "weight": "600",
        "color": "ink2"
      },
      "overline": {
        "size": 11.5,
        "line": 16,
        "weight": "600",
        "tracking": 0.92,
        "uppercase": true
      },
      "button": {
        "size": 16,
        "weight": "600"
      },
      "buttonSm": {
        "size": 15,
        "weight": "600"
      },
      "buttonXs": {
        "size": 14,
        "weight": "600"
      },
      "chip": {
        "size": 14.5,
        "weight": "500"
      },
      "onbChip": {
        "size": 15,
        "weight": "500"
      },
      "field": {
        "size": 16,
        "weight": "400"
      },
      "otp": {
        "size": 27,
        "weight": "600"
      },
      "tabLabel": {
        "size": 11,
        "line": 13,
        "weight": "500",
        "weightActive": "700"
      },
      "toast": {
        "size": 14,
        "line": 19,
        "weight": "500"
      },
      "serifWord": {
        "family": "InstrumentSerif-Italic",
        "note": "same size as its title, weight 400, one word only"
      }
    },
    "space": {
      "xxs": 2,
      "xs": 4,
      "s": 8,
      "m": 12,
      "l": 16,
      "xl": 20,
      "xxl": 24,
      "xxxl": 32,
      "screenPad": 20,
      "screenPadNarrow": 16,
      "topBar": 56,
      "footer": {
        "top": 22,
        "side": 20,
        "bottom": 34
      }
    },
    "radius": {
      "chipXs": 14,
      "field": 16,
      "otp": 14,
      "toast": 18,
      "card": 22,
      "list": 22,
      "onbCard": 20,
      "upNext": 26,
      "stepCard": 36,
      "sheetTop": 32,
      "onbSheetTop": 28,
      "tabBar": 37,
      "pill": 999
    },
    "size": {
      "iconBtn": 44,
      "button": 56,
      "buttonSm": 44,
      "buttonXs": 36,
      "field": 54,
      "onbField": 56,
      "otpBox": 62,
      "chip": 40,
      "chipSm": 34,
      "onbChip": 42,
      "listRowMin": 60,
      "timelineRowMin": 64,
      "toggle": [
        51,
        31
      ],
      "segment": 38,
      "sheetHandle": [
        40,
        5
      ],
      "weekDay": [
        44,
        58
      ],
      "tabBar": {
        "height": 74,
        "side": 14,
        "bottom": 24,
        "tabWidth": 66,
        "iconPill": [
          48,
          30
        ],
        "add": 60,
        "addRing": 5,
        "addRaise": -15,
        "fade": 150
      },
      "progressBar": 4,
      "minTap": 44
    },
    "shadow": {
      "e1": {
        "css": "0 1px 2px rgba(48,32,16,.05)",
        "ios": {
          "shadowColor": "#302010",
          "shadowOpacity": 0.05,
          "shadowRadius": 1,
          "shadowOffset": {
            "width": 0,
            "height": 1
          }
        },
        "androidElevation": 1
      },
      "e2": {
        "css": "0 1px 2px rgba(48,32,16,.04), 0 8px 24px -8px rgba(48,32,16,.12)",
        "ios": {
          "shadowColor": "#302010",
          "shadowOpacity": 0.12,
          "shadowRadius": 10,
          "shadowOffset": {
            "width": 0,
            "height": 6
          }
        },
        "androidElevation": 3
      },
      "e3": {
        "css": "0 2px 6px rgba(48,32,16,.06), 0 18px 40px -12px rgba(48,32,16,.24)",
        "ios": {
          "shadowColor": "#302010",
          "shadowOpacity": 0.2,
          "shadowRadius": 18,
          "shadowOffset": {
            "width": 0,
            "height": 12
          }
        },
        "androidElevation": 8
      },
      "tabBar": {
        "css": "0 2px 6px rgba(48,32,16,.06), 0 20px 40px -14px rgba(48,32,16,.28)",
        "ios": {
          "shadowColor": "#302010",
          "shadowOpacity": 0.22,
          "shadowRadius": 18,
          "shadowOffset": {
            "width": 0,
            "height": 12
          }
        },
        "androidElevation": 10
      },
      "btnPrimary": {
        "css": "0 8px 18px -10px rgba(27,24,21,.6)",
        "ios": {
          "shadowColor": "#1B1815",
          "shadowOpacity": 0.35,
          "shadowRadius": 8,
          "shadowOffset": {
            "width": 0,
            "height": 6
          }
        },
        "androidElevation": 4
      },
      "btnGold": {
        "css": "0 8px 18px -10px rgba(176,122,23,.7)",
        "ios": {
          "shadowColor": "#B07A17",
          "shadowOpacity": 0.45,
          "shadowRadius": 8,
          "shadowOffset": {
            "width": 0,
            "height": 6
          }
        },
        "androidElevation": 4
      },
      "fieldFocusRing": {
        "border": "1.5pt #1B1815",
        "ring": "4pt rgba(27,24,21,0.06) (onboarding 0.07)"
      }
    }
  },
  "child": {
    "color": {
      "cream": "#FFF6EA",
      "card": "rgba(255,253,248,0.97)",
      "cardLip": "rgba(214,196,168,0.95)",
      "ink": "#2E2925",
      "ink2": "#867B70",
      "ink3": "#B3A99D",
      "title": "#4A3222",
      "coral": "#FF7452",
      "coralLip": "#D9573A",
      "coralWord": "#E2572F",
      "lightsNumber": "#B9781C",
      "titleStrokeOrange": "#C9662F",
      "cap": "#B59A7A",
      "muted": "#7A5A3E",
      "panelMuted": "#8A7560",
      "panelChip": "#F3EBDD",
      "panelDivider": "#EFE4D2",
      "toggleOff": "#E2D6C3",
      "toggleOn": "#5DB38A",
      "success": "#5DB38A",
      "glowRing": "#FFD36A",
      "glowHalo": "rgba(255,205,90,0.85)",
      "glowLip": "#EDB648",
      "dotDone": "#F5B98F",
      "dotTodo": "#E9DCC6",
      "peekSquare": [
        "#FFB79C",
        "#FF9B78"
      ],
      "nightText": "#FFF1D6",
      "nightGradient": [
        "rgba(30,32,64,0)",
        "rgba(30,32,64,0.85)"
      ],
      "lockGrey": "#9C8A74",
      "ringTrack": "#EADCC6"
    },
    "font": {
      "display": "LilitaOne-Regular",
      "read": "Andika-Bold",
      "ui": "Nunito"
    },
    "type": {
      "hello": {
        "family": "display",
        "size": 46
      },
      "bigTitleStroked": {
        "family": "display",
        "size": 48,
        "strokeWidth": 9,
        "strokeColor": "#C9662F",
        "fill": "#FFFFFF",
        "note": "Hooray is 52 with stroke 10"
      },
      "cardTitle": {
        "family": "display",
        "size": 28,
        "line": 29.4
      },
      "doorLabel": {
        "family": "display",
        "size": 21
      },
      "button": {
        "family": "display",
        "size": 26
      },
      "lights": {
        "family": "display",
        "size": 25
      },
      "question": {
        "family": "read",
        "size": 25,
        "line": 30
      },
      "tileWord": {
        "family": "read",
        "size": 25
      },
      "letterSlot": {
        "family": "read",
        "size": 58
      },
      "letterTile": {
        "family": "read",
        "size": 66
      },
      "cap": {
        "family": "ui",
        "weight": "800",
        "size": 13,
        "tracking": 1.56,
        "uppercase": true
      },
      "panelTitle": {
        "family": "ui",
        "weight": "800",
        "size": 22
      },
      "panelRow": {
        "family": "ui",
        "weight": "800",
        "size": 17
      },
      "panelSub": {
        "family": "ui",
        "weight": "600",
        "size": 13.5
      }
    },
    "radius": {
      "card": 28,
      "tile": 30,
      "button": 30,
      "tray": 36,
      "bubble": [
        28,
        28,
        28,
        8
      ],
      "sticker": 64,
      "panel": 32,
      "letter": 24
    },
    "size": {
      "corner": 50,
      "cornerPos": {
        "left": 18,
        "top": 54
      },
      "lightsPill": {
        "height": 50,
        "right": 18,
        "top": 54
      },
      "speaker": 52,
      "playBig": 76,
      "quizTile": [
        110,
        236
      ],
      "quizTileX": [
        18,
        140,
        262
      ],
      "quizTileTop": 520,
      "trayTop": 652,
      "trayTopTall": 668,
      "minTap": 64
    },
    "shadow": {
      "card": "0 5px 0 rgba(214,196,168,.95), 0 18px 30px -14px rgba(110,70,30,.45)",
      "button": "0 6px 0 #D9573A, 0 18px 26px -12px rgba(160,60,20,.55)",
      "glow": "0 0 0 5px #FFD36A, 0 0 34px 10px rgba(255,205,90,.85), 0 6px 0 5px #EDB648",
      "tray": "0 -10px 30px -12px rgba(110,70,30,.25)",
      "prop": "drop-shadow 0 8px 8px rgba(110,70,30,.25)"
    },
    "motion": "see child-v15/motion.md and tokens.ts motion"
  },
  "motion": {
    "pressScale": 0.93,
    "pressTranslateY": 3,
    "pressMs": 260,
    "push": 450,
    "fade": [
      250,
      400
    ],
    "sheetSpring": {
      "damping": 22,
      "stiffness": 220
    },
    "stickerSpring": {
      "damping": 12,
      "stiffness": 180
    },
    "rippleMs": 650,
    "rippleFrom": 44,
    "rippleTo": 164,
    "lightOrbStagger": 380,
    "lightOrbArc": 850,
    "hintDelay": 6000,
    "hintGlowIn": 1000,
    "holdToExit": 3000,
    "playPulseEvery": 4000,
    "reduceMotion": "replace all movement with 200ms fades; no particles"
  },
  "breakpoints": {
    "phoneSmall": 360,
    "phoneMax": 430,
    "tablet": 600,
    "tabletWide": 1000,
    "columns": {
      "onboarding": 480,
      "parent": 600,
      "parentWide": 720,
      "sheet": 540,
      "tabBar": 520
    }
  },
  "dynamicType": {
    "bodyMax": 1.3,
    "titleMax": 1.2,
    "tabLabelMax": 1,
    "childMax": 1.15
  }
} as const;

export const tokens = raw;
export const parent = raw.parent;
export const child = raw.child;
export const motion = raw.motion;
export const breakpoints = raw.breakpoints;

/** Font family names as registered with expo-font (see fonts.md). */
export const fontFamily = {
  geist400: 'Geist-Regular',
  geist500: 'Geist-Medium',
  geist600: 'Geist-SemiBold',
  geist700: 'Geist-Bold',
  geist800: 'Geist-Bold',
  serifItalic: 'InstrumentSerif-Italic',
  serif: 'InstrumentSerif-Italic',
  lilita: 'LilitaOne-Regular',
  andika: 'Andika-Bold',
  nunito: 'Nunito',
  nunito600: 'Nunito',
  nunito700: 'Nunito',
  nunito800: 'Nunito',
} as const;

/** Map a Geist weight to its static family (RN cannot pick weights from one family reliably on Android). */
const GEIST = {
  '400': fontFamily.geist400,
  '500': fontFamily.geist500,
  '600': fontFamily.geist600,
  '700': fontFamily.geist700,
  '800': fontFamily.geist800,
} as const;

export function geist(weight: '400' | '500' | '600' | '700' | '800') {
  return { fontFamily: GEIST[weight] };
}

type ShadowKey = keyof typeof raw.parent.shadow;
/** Cross-platform shadow for a parent shadow token. */
type IosShadow = {
  shadowColor: string;
  shadowOpacity: number;
  shadowRadius: number;
  shadowOffset: { width: number; height: number };
};

function isShadowToken(value: object): value is { css: string; ios: IosShadow; androidElevation: number } {
  return 'ios' in value && 'css' in value && 'androidElevation' in value;
}

export function shadow(key: Exclude<ShadowKey, 'fieldFocusRing'>): ViewStyle {
  const token = raw.parent.shadow[key];
  if (!isShadowToken(token)) return {};
  return (
    Platform.select<ViewStyle>({
      ios: { ...token.ios },
      android: { elevation: token.androidElevation, shadowColor: token.ios.shadowColor },
      default: { boxShadow: token.css } as ViewStyle,
    }) ?? {}
  );
}

/** Child card "lip" shadow: a 5 pt solid lip under the card plus a soft drop. Draw the lip as an absolutely
 *  positioned View (same radius, color child.color.cardLip, offset y = 5) behind the card, then add shadow('e2')-like softness. */
export const childCardLip = { offsetY: 5, color: raw.child.color.cardLip } as const;

/** Clamp helper used by the responsive rules in BUILD-EVERYTHING-PROMPT.md. */
export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
