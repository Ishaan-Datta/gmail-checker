import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const root = new URL("../", import.meta.url);

function extract(source, startMarker, endMarker) {
    const start = source.indexOf(startMarker);
    const end = source.indexOf(endMarker, start);
    assert.notEqual(start, -1, `Missing source marker: ${startMarker}`);
    assert.notEqual(end, -1, `Missing source marker: ${endMarker}`);
    return source.slice(start, end);
}

function createContext(values = {}) {
    const context = vm.createContext({
        console: {log() {}, info() {}, warn() {}, error() {}},
        setTimeout,
        clearTimeout,
        structuredClone,
        URL,
        URLSearchParams,
        ...values
    });
    vm.runInContext(`
        String.prototype.equalsIgnoreCase = function(other) {
            return this.toLowerCase() === String(other).toLowerCase();
        };
        Array.prototype.first = function() { return this[0]; };
        Date.prototype.addSeconds = function(seconds) {
            return new Date(this.getTime() + seconds * 1000);
        };
        Date.prototype.isAfter = function(other = new Date()) { return this > other; };
    `, context);
    return context;
}

test("concurrent 401 responses share one refresh and both retry with the new token", async () => {
    const source = await readFile(new URL("public/js/common.js", root), "utf8");
    const oauthSource = extract(source, "function eStr(", "\nfunction DetectSleepMode(");
    const tokenState = {
        tokens: [{
            userEmail: "user@example.com",
            access_token: "old-access",
            refresh_token: "refresh-token",
            expires_in: 3600,
            expiryDate: new Date(Date.now() + 3600_000),
            scopes: ["gmail"]
        }]
    };
    const storage = {
        async getEncryptedObj() { return structuredClone(tokenState.tokens); },
        async setEncryptedObj(_key, value) { tokenState.tokens = structuredClone(value); }
    };
    const lockTails = new Map();
    const locks = {
        request(name, callback) {
            const previous = lockTails.get(name) || Promise.resolve();
            const result = previous.then(callback, callback);
            lockTails.set(name, result.catch(() => {}));
            return result;
        }
    };
    let oldRequests = 0;
    let releaseRefresh;
    const bothOldRequestsStarted = new Promise(resolve => { releaseRefresh = resolve; });
    let refreshRequests = 0;
    const authorizationHeaders = [];
    const encode = value => [...value].map(char => String.fromCharCode(char.charCodeAt(0) + 1)).join("");
    const context = createContext({
        storage,
        navigator: {locks},
        Scopes: {GMAIL_MODIFY: "gmail"},
        ErrorCodes: {UNAUTHORIZED: 401},
        Urls: {OauthToken: "https://token.test"},
        ITEM_ID: "test-extension",
        dateReviver() {},
        async fetchJSON(url, _data, options) {
            if (url === "https://token.test") {
                refreshRequests++;
                await bothOldRequestsStarted;
                return encode(JSON.stringify({access_token: "new-access", expires_in: 3600, token_type: "Bearer"}));
            }
            authorizationHeaders.push(options.headers.Authorization);
            if (options.headers.Authorization === "Bearer old-access") {
                oldRequests++;
                if (oldRequests === 2) {
                    releaseRefresh();
                }
                throw {error: {message: "Unauthorized", code: 401, status: 401}};
            }
            return {ok: true};
        },
        async removeCachedAuthToken() {},
        async revokeOAuthToken() {},
        chrome: {identity: {}}
    });
    vm.runInContext(oauthSource, context);
    const oauth = vm.runInContext("new OAuthForDevices({storageKey: 'tokens', scopes: ['gmail']})", context);

    const responses = await Promise.all([
        oauth.send({userEmail: "user@example.com", url: "https://gmail.test/messages"}),
        oauth.send({userEmail: "user@example.com", url: "https://gmail.test/messages"})
    ]);

    assert.deepEqual(responses, [{ok: true}, {ok: true}]);
    assert.equal(refreshRequests, 1);
    assert.equal(authorizationHeaders.filter(header => header === "Bearer old-access").length, 2);
    assert.equal(authorizationHeaders.filter(header => header === "Bearer new-access").length, 2);
    assert.equal(tokenState.tokens[0].access_token, "new-access");
});

test("move applies destination and removals in one request and mutates locally only after success", async () => {
    const source = await readFile(new URL("public/js/account.js", root), "utf8");
    const accountSource = source.slice(source.indexOf("function Account()"));
    const requests = [];
    let shouldFail = false;
    let serializationCount = 0;
    const storageValues = {
        accountAddingMethod: "oauth",
        showEOM: false,
        hideSentFrom: false,
        emailSettings: {},
        movingMarksAsRead: true,
        unreadCount: 1
    };
    const storage = {
        defaults: {conversationView: false},
        async get(key) { return storageValues[key]; },
        async set() {},
        async setDate() {}
    };
    const context = createContext({
        storage,
        MailAction: {
            REPLY: "reply",
            APPLY_LABEL: "applyLabel",
            REMOVE_LABEL: "removeLabel",
            MOVE_LABEL: "moveLabel"
        },
        GmailAPI: {URL: "https://gmail.test/", labels: {INBOX: "INBOX", UNREAD: "UNREAD"}},
        oAuthForEmails: {
            async ensureTokenForEmail() {},
            async send(params) {
                requests.push(structuredClone(params));
                if (shouldFail) {
                    throw new Error("request failed");
                }
                return {ok: true};
            }
        },
        getGmailAPILabelId: label => label,
        isSystemLabel: label => label === "INBOX" || label === "UNREAD",
        accounts: [],
        async serializeAccounts() { serializationCount++; },
        async updateBadge() {},
        showCouldNotCompleteActionNotification() {},
        logError() {},
        deepClone: structuredClone
    });
    vm.runInContext(accountSource, context);
    const account = vm.runInContext("new Account()", context);
    await account.init({accountNumber: 0, email: "user@example.com"});
    account.unreadCount = 1;
    const mail = {id: "message-1", labels: ["INBOX", "UNREAD"], account};
    account.setMail([mail]);

    await account.executeMailAction({mail, action: "moveLabel", label: "Label_123"});

    assert.equal(requests.length, 1);
    assert.deepEqual(requests[0].data, {
        addLabelIds: ["Label_123"],
        removeLabelIds: ["INBOX", "UNREAD"]
    });
    assert.deepEqual(mail.labels, ["Label_123"]);
    assert.equal(account.getMails().length, 0);
    assert.equal(serializationCount, 1);

    shouldFail = true;
    const failedMail = {id: "message-2", labels: ["INBOX", "UNREAD"], account};
    account.setMail([failedMail]);
    await assert.rejects(
        account.executeMailAction({mail: failedMail, action: "moveLabel", label: "Label_456"}),
        /request failed/
    );
    assert.deepEqual(failedMail.labels, ["INBOX", "UNREAD"]);
    assert.equal(account.getMails().length, 1);
    assert.equal(serializationCount, 1);
});
