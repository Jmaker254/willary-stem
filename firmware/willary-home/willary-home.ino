/*
 * Willary STEM — universal home-automation firmware (ESP32)
 * ==========================================================
 * ONE firmware for every board. What's fitted (DHT11/DHT22, OLED or LCD,
 * ultrasonic tank sensor, 0–8 relays, which pins) is NOT in this file: it's the
 * board's profile, set on the admin device page at iot.willarystem.com. The
 * board downloads it, saves it, and restarts into it. No reflashing.
 *
 * First start: the board opens a hotspot "Willary-Setup-XXXX". Join it with a
 * phone, enter the home Wi-Fi + Device ID + device key, save.
 * Change Wi-Fi later: hold BOOT (GPIO 0) for 5 seconds.
 *
 * Arduino IDE: Board "ESP32 Dev Module" (esp32 core by Espressif, 3.x).
 * Libraries (Library Manager):
 *   - ArduinoJson (Benoit Blanchon) 7.x
 *   - DHT sensor library (Adafruit) + Adafruit Unified Sensor
 *   - Adafruit SSD1306, Adafruit SH110X, Adafruit GFX Library
 *   - LiquidCrystal I2C (Frank de Brabander)
 */
#include <WiFi.h>
#include <WebServer.h>
#include <DNSServer.h>
#include <ESPmDNS.h>
#include <Preferences.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <Wire.h>
#include <ArduinoJson.h>
#include <DHT.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <Adafruit_SH110X.h>
#include <LiquidCrystal_I2C.h>

#define FW_VERSION "home-1.0.0"
static const char* SERVER = "https://iot.willarystem.com";
static const int BOOT_PIN = 0;
static const int MAX_RELAYS = 8;

// ---------------------------------------------------------------------------
// Saved settings (NVS)
// ---------------------------------------------------------------------------
Preferences prefs;
String wifiSsid, wifiPass, devId, devKey;
String cfgJson;      // the profile JSON from the server
int cfgVersion = 0;  // its version

void loadSaved() {
  prefs.begin("willary", true);
  wifiSsid = prefs.getString("ssid", "");
  wifiPass = prefs.getString("pass", "");
  devId = prefs.getString("id", "");
  devKey = prefs.getString("key", "");
  cfgJson = prefs.getString("cfg", "");
  cfgVersion = prefs.getInt("cfgv", 0);
  prefs.end();
}

void saveCreds(const String& ssid, const String& pass, const String& id, const String& key) {
  prefs.begin("willary", false);
  prefs.putString("ssid", ssid);
  prefs.putString("pass", pass);
  prefs.putString("id", id);
  prefs.putString("key", key);
  prefs.end();
}

void saveConfig(const String& json, int version) {
  prefs.begin("willary", false);
  prefs.putString("cfg", json);
  prefs.putInt("cfgv", version);
  prefs.end();
}

void forgetWifi() {
  prefs.begin("willary", false);
  prefs.remove("ssid");
  prefs.remove("pass");
  prefs.end();
}

// ---------------------------------------------------------------------------
// Hardware, built from the profile at start-up
// ---------------------------------------------------------------------------
enum DisplayType { D_NONE, D_SSD1306, D_SH1106, D_LCD1602, D_LCD2004 };

struct Relay {
  String name;
  int pin;
  bool activeLow;
  bool on;
};

DHT* dht = nullptr;
Adafruit_SSD1306* ssd = nullptr;
Adafruit_SH1106G* sh = nullptr;
Adafruit_GFX* gfx = nullptr;
LiquidCrystal_I2C* lcd = nullptr;
DisplayType displayType = D_NONE;
int lcdCols = 16, lcdRows = 2;

bool hasLevel = false;
int trigPin = -1, echoPin = -1;
float emptyCm = 120, fullCm = 20, tankLitres = 0;

Relay relays[MAX_RELAYS];
int relayCount = 0;

// Latest readings (NAN = none)
float tempC = NAN, humidity = NAN, levelPct = NAN, distCm = NAN;

void relayWrite(Relay& r, bool on) {
  r.on = on;
  digitalWrite(r.pin, (on != r.activeLow) ? HIGH : LOW);
}

void applyConfig() {
  if (cfgJson.length() == 0) {
    Serial.println("[cfg] no profile yet — set it on the admin device page");
    return;
  }
  JsonDocument doc;
  if (deserializeJson(doc, cfgJson)) {
    Serial.println("[cfg] stored profile unreadable");
    return;
  }

  // Relays first, and OFF — set the level before switching the pin to output
  // so nothing clicks on at boot.
  JsonArray rs = doc["relays"].as<JsonArray>();
  relayCount = 0;
  for (JsonObject r : rs) {
    if (relayCount >= MAX_RELAYS) break;
    Relay& x = relays[relayCount++];
    x.name = r["name"] | "Relay";
    x.pin = r["pin"] | -1;
    x.activeLow = r["activeLow"] | true;
    digitalWrite(x.pin, x.activeLow ? HIGH : LOW);
    pinMode(x.pin, OUTPUT);
    x.on = false;
  }

  String climate = doc["climate"]["type"] | "none";
  if (climate == "dht11" || climate == "dht22") {
    dht = new DHT(doc["climate"]["pin"] | 4, climate == "dht11" ? DHT11 : DHT22);
    dht->begin();
  }

  String disp = doc["display"]["type"] | "none";
  int addr = doc["display"]["addr"] | 0x3C;
  if (disp != "none") Wire.begin(doc["i2c"]["sda"] | 21, doc["i2c"]["scl"] | 22);
  if (disp == "ssd1306") {
    ssd = new Adafruit_SSD1306(128, 64, &Wire, -1);
    if (ssd->begin(SSD1306_SWITCHCAPVCC, addr)) { gfx = ssd; displayType = D_SSD1306; }
  } else if (disp == "sh1106") {
    sh = new Adafruit_SH1106G(128, 64, &Wire, -1);
    if (sh->begin(addr, true)) { gfx = sh; displayType = D_SH1106; }
  } else if (disp == "lcd1602" || disp == "lcd2004") {
    lcdCols = disp == "lcd2004" ? 20 : 16;
    lcdRows = disp == "lcd2004" ? 4 : 2;
    lcd = new LiquidCrystal_I2C(addr, lcdCols, lcdRows);
    lcd->init();
    lcd->backlight();
    displayType = disp == "lcd2004" ? D_LCD2004 : D_LCD1602;
  }
  if (disp != "none" && displayType == D_NONE) Serial.printf("[cfg] screen not found at 0x%02X — check wiring/address\n", addr);

  String level = doc["level"]["type"] | "none";
  if (level == "ultrasonic") {
    hasLevel = true;
    trigPin = doc["level"]["trig"] | 5;
    echoPin = doc["level"]["echo"] | 18;
    emptyCm = doc["level"]["emptyCm"] | 120.0;
    fullCm = doc["level"]["fullCm"] | 20.0;
    tankLitres = doc["level"]["litres"] | 0.0;
    pinMode(trigPin, OUTPUT);
    digitalWrite(trigPin, LOW);
    pinMode(echoPin, INPUT);
  }
  Serial.printf("[cfg] v%d: climate=%s display=%s level=%s relays=%d\n", cfgVersion, climate.c_str(), disp.c_str(), level.c_str(), relayCount);
}

// ---------------------------------------------------------------------------
// Sensors
// ---------------------------------------------------------------------------
float pingCm() {
  digitalWrite(trigPin, LOW);
  delayMicroseconds(3);
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(12);
  digitalWrite(trigPin, LOW);
  unsigned long us = pulseIn(echoPin, HIGH, 30000UL);  // ~5 m max
  return us == 0 ? NAN : us * 0.0343f / 2.0f;
}

void readSensors() {
  if (dht) {
    float t = dht->readTemperature(), h = dht->readHumidity();
    if (!isnan(t) && !isnan(h)) { tempC = t; humidity = h; }
  }
  if (hasLevel) {
    // Median of 5 pings — ultrasonic sensors throw the odd wild reading.
    float v[5];
    int n = 0;
    for (int i = 0; i < 5; i++) {
      float d = pingCm();
      if (!isnan(d)) v[n++] = d;
      delay(40);
    }
    if (n >= 3) {
      for (int i = 0; i < n; i++)
        for (int j = i + 1; j < n; j++)
          if (v[j] < v[i]) { float t = v[i]; v[i] = v[j]; v[j] = t; }
      distCm = v[n / 2];
      float pct = (emptyCm - distCm) * 100.0f / (emptyCm - fullCm);
      levelPct = constrain(pct, 0.0f, 100.0f);
    }
  }
}

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------
bool online = false;
String statusLine = "Starting...";

String relayBits() {
  String s;
  for (int i = 0; i < relayCount; i++) s += relays[i].on ? '1' : '0';
  return s;
}

void drawScreen() {
  if (displayType == D_NONE) return;
  String t = isnan(tempC) ? "--" : String(tempC, 1);
  String h = isnan(humidity) ? "--" : String((int)round(humidity));
  String l = isnan(levelPct) ? "--" : String((int)round(levelPct));

  if (gfx) {
    gfx->fillScreen(0);
    gfx->setTextColor(1);
    gfx->setTextSize(1);
    gfx->setCursor(0, 0);
    gfx->print(online ? "Willary  online" : "Willary  offline");
    if (dht) {
      gfx->setTextSize(2);
      gfx->setCursor(0, 12);
      gfx->print(t);
      gfx->print("C ");
      gfx->print(h);
      gfx->print("%");
    }
    if (hasLevel) {
      gfx->setTextSize(1);
      gfx->setCursor(0, 34);
      gfx->print("Tank ");
      gfx->print(l);
      gfx->print("%");
      int w = isnan(levelPct) ? 0 : (int)(levelPct * 0.66f);
      gfx->drawRect(60, 34, 68, 8, 1);
      gfx->fillRect(61, 35, w, 6, 1);
    }
    gfx->setTextSize(1);
    gfx->setCursor(0, 46);
    for (int i = 0; i < relayCount; i++) {
      gfx->print(i + 1);
      gfx->print(relays[i].on ? "#" : ".");
      gfx->print(" ");
    }
    gfx->setCursor(0, 56);
    gfx->print(statusLine.substring(0, 21));
    if (ssd) ssd->display();
    if (sh) sh->display();
  } else if (lcd) {
    char row[24];
    lcd->clear();
    snprintf(row, sizeof row, "T%sC H%s%%", t.c_str(), h.c_str());
    lcd->setCursor(0, 0);
    lcd->print(dht ? row : (online ? "Willary online" : "Willary offline"));
    String r1 = hasLevel ? "Tank " + l + "% " : "";
    if (relayCount) r1 += "R" + relayBits();
    lcd->setCursor(0, 1);
    lcd->print(r1.substring(0, lcdCols));
    if (lcdRows == 4) {
      lcd->setCursor(0, 2);
      lcd->print(online ? "Online" : "Offline");
      lcd->setCursor(0, 3);
      lcd->print(statusLine.substring(0, lcdCols));
    }
  }
}

// ---------------------------------------------------------------------------
// Setup hotspot (captive portal)
// ---------------------------------------------------------------------------
WebServer web(80);
DNSServer dns;
bool portalMode = false;

String htmlEscape(const String& s) {
  String o;
  for (char c : s) {
    if (c == '<') o += "&lt;";
    else if (c == '>') o += "&gt;";
    else if (c == '"') o += "&quot;";
    else if (c == '&') o += "&amp;";
    else o += c;
  }
  return o;
}

const char* PAGE_HEAD =
  "<!doctype html><html><head><meta name=viewport content='width=device-width,initial-scale=1'>"
  "<title>Willary setup</title><style>body{font-family:system-ui,sans-serif;max-width:420px;margin:24px auto;padding:0 16px;color:#0f172a}"
  "h1{font-size:1.4rem;background:linear-gradient(90deg,#2A7BEF,#7B1AB7);-webkit-background-clip:text;color:transparent}"
  "label{display:block;font-weight:600;margin:14px 0 4px}input,select{width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:10px;font-size:1rem;box-sizing:border-box}"
  "button{margin-top:18px;width:100%;padding:12px;border:0;border-radius:999px;color:#fff;font-weight:700;font-size:1rem;background:linear-gradient(90deg,#2A7BEF,#7B1AB7)}"
  "small{color:#64748b}.card{background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:12px 14px;margin:10px 0}</style></head><body>";

void handlePortalRoot() {
  int n = WiFi.scanNetworks();
  String opts;
  for (int i = 0; i < n && i < 20; i++) opts += "<option value=\"" + htmlEscape(WiFi.SSID(i)) + "\">";
  String p = PAGE_HEAD;
  p += "<h1>Willary board setup</h1><form method=post action=/save>";
  p += "<label>Home Wi-Fi name</label><input name=ssid list=nets required value=\"" + htmlEscape(wifiSsid) + "\"><datalist id=nets>" + opts + "</datalist>";
  p += "<label>Wi-Fi password</label><input name=pass type=password>";
  p += "<label>Device ID</label><input name=id required placeholder=wsd_... value=\"" + htmlEscape(devId) + "\">";
  p += "<label>Device key</label><input name=key type=password placeholder=\"" + String(devKey.length() ? "(keep the saved key)" : "") + "\">";
  p += "<small>Both are on the device page in the Willary admin.</small><button>Save &amp; connect</button></form></body></html>";
  web.send(200, "text/html", p);
}

void handlePortalSave() {
  String ssid = web.arg("ssid"), pass = web.arg("pass"), id = web.arg("id"), key = web.arg("key");
  ssid.trim();
  id.trim();
  key.trim();
  if (ssid.isEmpty() || id.isEmpty() || (key.isEmpty() && devKey.isEmpty())) {
    web.send(400, "text/plain", "Wi-Fi name, Device ID and device key are needed.");
    return;
  }
  saveCreds(ssid, pass, id, key.isEmpty() ? devKey : key);
  web.send(200, "text/html", String(PAGE_HEAD) + "<h1>Saved ✔</h1><p>The board is restarting and joining <b>" + htmlEscape(ssid) +
                               "</b>. You can close this page.</p></body></html>");
  delay(1500);
  ESP.restart();
}

void startPortal() {
  portalMode = true;
  String mac = WiFi.macAddress();
  mac.replace(":", "");
  String ap = "Willary-Setup-" + mac.substring(8);
  WiFi.mode(WIFI_AP_STA);
  WiFi.softAP(ap.c_str());
  dns.start(53, "*", WiFi.softAPIP());
  web.on("/", HTTP_GET, handlePortalRoot);
  web.on("/save", HTTP_POST, handlePortalSave);
  web.onNotFound([]() {  // phones probe random URLs — send them all to the form
    web.sendHeader("Location", "http://192.168.4.1/", true);
    web.send(302, "text/plain", "");
  });
  web.begin();
  statusLine = "Join " + ap;
  Serial.println("[setup] hotspot " + ap + " — open 192.168.4.1");
  drawScreen();
}

// ---------------------------------------------------------------------------
// Local status page (on the home network): http://willary-xxxx.local
// ---------------------------------------------------------------------------
void handleLocalRoot() {
  String p = PAGE_HEAD;
  p += "<meta http-equiv=refresh content=10><h1>" + htmlEscape(devId) + "</h1>";
  p += String("<div class=card>Server: <b>") + (online ? "connected" : "not reachable") + "</b><br><small>" + htmlEscape(statusLine) + "</small></div>";
  if (dht) p += "<div class=card>Temperature <b>" + (isnan(tempC) ? String("--") : String(tempC, 1)) + " °C</b> · Humidity <b>" + (isnan(humidity) ? String("--") : String((int)round(humidity))) + " %</b></div>";
  if (hasLevel) p += "<div class=card>Tank <b>" + (isnan(levelPct) ? String("--") : String((int)round(levelPct))) + " %</b> <small>(" + (isnan(distCm) ? String("--") : String(distCm, 0)) + " cm to water)</small></div>";
  for (int i = 0; i < relayCount; i++) p += "<div class=card>" + htmlEscape(relays[i].name) + ": <b>" + (relays[i].on ? "ON" : "off") + "</b></div>";
  p += "<small>Switch from the Willary dashboard. Firmware " FW_VERSION ", profile v" + String(cfgVersion) + ".</small></body></html>";
  web.send(200, "text/html", p);
}

void handleLocalJson() {
  JsonDocument d;
  d["id"] = devId;
  d["online"] = online;
  d["fw"] = FW_VERSION;
  d["cfgv"] = cfgVersion;
  if (!isnan(tempC)) d["temp"] = tempC;
  if (!isnan(humidity)) d["hum"] = humidity;
  if (!isnan(levelPct)) d["level"] = levelPct;
  d["relays"] = relayBits();
  String out;
  serializeJson(d, out);
  web.send(200, "application/json", out);
}

// ---------------------------------------------------------------------------
// Talking to iot.willarystem.com
// ---------------------------------------------------------------------------
WiFiClientSecure tls;
unsigned long pollMs = 30000, intervalMs = 60000;
unsigned long lastSync = 0, lastPost = 0, lastRead = 0;

bool request(HTTPClient& http, const String& url) {
  // NOTE: setInsecure() encrypts but doesn't check the server certificate.
  // For extra safety, load the server's root CA with tls.setCACert(...).
  tls.setInsecure();
  http.setReuse(true);
  http.setTimeout(8000);
  if (!http.begin(tls, url)) return false;
  http.addHeader("X-Device-Id", devId);
  http.addHeader("X-Device-Key", devKey);
  return true;
}

/** Returns true if a relay just switched (so we report back right away). */
bool sync() {
  HTTPClient http;
  String url = String(SERVER) + "/api/iot/sync?v=" + cfgVersion + "&fw=" FW_VERSION "&r=" + relayBits();
  if (!request(http, url)) return false;
  int code = http.GET();
  String body = code > 0 ? http.getString() : "";
  http.end();

  if (code == 401) { online = false; statusLine = "Wrong ID or key"; pollMs = 60000; return false; }
  if (code == 403) { online = false; statusLine = "Device disabled"; pollMs = 60000; return false; }
  if (code == 429) { pollMs = 10000; return false; }
  if (code != 200) { online = false; statusLine = "Server error " + String(code); pollMs = 15000; return false; }

  JsonDocument d;
  if (deserializeJson(d, body)) return false;
  online = true;
  statusLine = d["name"] | "Connected";

  int v = d["v"] | 0;
  if (v != cfgVersion && d["cfg"].is<JsonObject>()) {
    String json;
    serializeJson(d["cfg"], json);
    saveConfig(json, v);
    Serial.printf("[cfg] new profile v%d — restarting into it\n", v);
    statusLine = "New settings, restart";
    drawScreen();
    delay(500);
    ESP.restart();
  }

  String want = d["relays"] | "";
  bool changed = false;
  for (int i = 0; i < relayCount && i < (int)want.length(); i++) {
    bool on = want[i] == '1';
    if (relays[i].on != on) { relayWrite(relays[i], on); changed = true; }
  }
  if (changed) drawScreen();

  pollMs = constrain((int)(d["poll"] | 30), 2, 300) * 1000UL;
  intervalMs = constrain((int)(d["interval"] | 60), 30, 3600) * 1000UL;
  return changed;
}

void postReadings() {
  JsonDocument d;
  JsonObject v = d["values"].to<JsonObject>();
  if (!isnan(tempC)) v["temp"] = round(tempC * 10) / 10.0;
  if (!isnan(humidity)) v["hum"] = round(humidity);
  if (!isnan(levelPct)) {
    v["level"] = round(levelPct);
    if (tankLitres > 0) v["litres"] = round(levelPct * tankLitres / 100.0);
  }
  for (int i = 0; i < relayCount; i++) v["relay" + String(i + 1)] = relays[i].on ? 1 : 0;
  if (v.size() == 0) return;

  String body;
  serializeJson(d, body);
  HTTPClient http;
  if (!request(http, String(SERVER) + "/api/iot/ingest")) return;
  http.addHeader("Content-Type", "application/json");
  int code = http.POST(body);
  http.end();
  Serial.printf("[post] %d %s\n", code, body.c_str());
}

// ---------------------------------------------------------------------------
void setup() {
  Serial.begin(115200);
  pinMode(BOOT_PIN, INPUT_PULLUP);
  loadSaved();
  applyConfig();  // works offline too, from the last saved profile
  drawScreen();

  if (wifiSsid.isEmpty() || devId.isEmpty() || devKey.isEmpty()) {
    startPortal();
    return;
  }

  WiFi.mode(WIFI_STA);
  String host = "willary-" + (devId.startsWith("wsd_") ? devId.substring(4) : devId);
  WiFi.setHostname(host.c_str());
  WiFi.begin(wifiSsid.c_str(), wifiPass.c_str());
  statusLine = "Wi-Fi " + wifiSsid;
  drawScreen();
  unsigned long t0 = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - t0 < 20000) delay(250);
  if (WiFi.status() != WL_CONNECTED) Serial.println("[wifi] not connected yet — will keep trying");

  MDNS.begin(host.c_str());
  web.on("/", HTTP_GET, handleLocalRoot);
  web.on("/status.json", HTTP_GET, handleLocalJson);
  web.begin();
  Serial.println("[local] http://" + host + ".local");
  readSensors();
  lastRead = millis();
}

unsigned long bootHeldSince = 0;

void loop() {
  web.handleClient();
  if (portalMode) {
    dns.processNextRequest();
    return;
  }

  // Hold BOOT 5 s: forget Wi-Fi and reopen the setup hotspot.
  if (digitalRead(BOOT_PIN) == LOW) {
    if (!bootHeldSince) bootHeldSince = millis();
    if (millis() - bootHeldSince > 5000) {
      forgetWifi();
      statusLine = "Wi-Fi reset";
      drawScreen();
      delay(500);
      ESP.restart();
    }
  } else bootHeldSince = 0;

  unsigned long now = millis();
  if (now - lastRead > 3000) {
    readSensors();
    drawScreen();
    lastRead = now;
  }

  if (WiFi.status() != WL_CONNECTED) {
    if (online) { online = false; statusLine = "Wi-Fi lost"; }
    static unsigned long lastRetry = 0;
    if (now - lastRetry > 15000) { WiFi.reconnect(); lastRetry = now; }
    return;
  }

  if (lastSync == 0 || now - lastSync > pollMs) {
    bool switched = sync();
    lastSync = switched ? 0 : millis();  // switched: report the new state straight away
  }
  if (lastPost == 0 || now - lastPost > intervalMs) {
    postReadings();
    lastPost = millis();
  }
}
