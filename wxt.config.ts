import { defineConfig } from "wxt";

const backgroundScripts = [
  "lib/Autolinker.js",
  "js/common.js",
  "js/checkerPlusForGmail.js",
  "js/mime/addressparser.js",
  "js/mime/buffer.js",
  "js/mime/iconv.js",
  "js/mime/encoding.js",
  "js/mime/mimelib.js",
  "js/account.js",
  "js/mail.js",
  "js/off_screen.js",
  "js/background.js",
];

export default defineConfig({
  manifestVersion: 3,
  zip: {
    excludeSources: ["checkergmail.xpi"],
  },
  suppressWarnings: {
    firefoxDataCollection: true,
  },
  manifest: {
    name: "Checker Plus for Gmail",
    description: "__MSG_description__",
    homepage_url: "https://jasonsavard.com?ref=homepage_url&ext=gmail",
    browser_specific_settings: {
      gecko: {
        id: "checkerplusforgmail@jasonsavard.com",
      },
    },
    action: {
      default_icon: {
        19: "/images/browserButtons/default/not_logged_in.png",
        38: "/images/browserButtons/default/not_logged_in_retina.png",
      },
      default_title: "Checker Plus for Gmail™",
    },
    icons: {
      16: "/images/icons/icon_16.png",
      32: "/images/icons/icon_32.png",
      48: "/images/icons/icon_48.png",
      64: "/images/icons/icon_64.png",
      128: "/images/icons/icon_128.png",
    },
    options_ui: {
      page: "options.html",
      open_in_tab: true,
    },
    commands: {
      activateExtension: { description: "__MSG_activateExtension__" },
      compose: { description: "__MSG_compose__" },
      quickComposeEmail: { description: "__MSG_quickComposeEmail__" },
      refresh: { description: "__MSG_refresh__" },
      markAsReadInNotificationWindow: {
        description: "__MSG_markAsReadInNotificationWindow__",
      },
      markAllAsRead: { description: "__MSG_markAllAsRead__" },
      openEmailDisplayedInNotificationWindow: {
        description: "__MSG_openEmailDisplayedInNotificationWindow__",
      },
      dnd: { description: "__MSG_doNotDisturb__" },
    },
    content_scripts: [
      {
        all_frames: true,
        js: ["js/tabletView.js"],
        matches: ["https://mail.google.com/mail/mu/mp/*"],
        include_globs: [
          "https://mail.google.com/mail/mu/*mui=checkerPlusForGmail*",
        ],
        run_at: "document_start",
      },
    ],
    default_locale: "en",
    permissions: [
      "alarms",
      "activeTab",
      "tabs",
      "idle",
      "notifications",
      "storage",
      "contextMenus",
      "identity",
      "cookies",
      "declarativeNetRequestWithHostAccess",
      "scripting",
    ],
    optional_permissions: ["webRequest"],
    host_permissions: ["https://mail.google.com/"],
    optional_host_permissions: ["https://*.googleusercontent.com/"],
    web_accessible_resources: [
      {
        resources: ["options.html", "contribute.html"],
        matches: [
          "https://*.jasonsavard.com/*",
          "https://checkout.stripe.com/*",
          "https://www.paypal.com/*",
          "https://nowpayments.io/*",
        ],
      },
      {
        resources: ["css/tabletView.css"],
        matches: ["https://mail.google.com/*"],
      },
    ],
  },
  hooks: {
    "build:manifestGenerated": (wxt, manifest) => {
      manifest.version = "36.4";
      manifest.background = {
        scripts:
          wxt.config.mode === "development"
            ? [...backgroundScripts, "background.js"]
            : backgroundScripts,
      };
      manifest.action ??= {};
      manifest.action.default_popup =
        "popup.html?source=toolbar&setVia=manifest";
    },
  },
});
