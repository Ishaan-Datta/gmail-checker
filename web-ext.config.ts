import process from "node:process";
import { defineWebExtConfig } from "wxt";

const firefox = process.env.FIREFOX_BINARY;

export default defineWebExtConfig({
  binaries: firefox ? { firefox } : undefined,
  startUrls: ["https://mail.google.com/"],
});
