#define NOMINMAX
#include <windows.h>
#include <shellapi.h>
#include <shellscalingapi.h>
#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <cwchar>
#include <deque>
#include <fstream>
#include <memory>
#include <mutex>
#include <random>
#include <string>
#include <thread>
#include "graphics.h"
#include "laser.h"

constexpr double kPi = 3.141592653589793;
constexpr double kTau = 2.0 * kPi;
constexpr double kMinInterval = 1.0 / 60.0;
constexpr double kElevSin = 0.374606593415912; // sin(22 deg), matches CatRig.ELEVATION

constexpr UINT kMsgTray = WM_APP + 1;
constexpr UINT kMsgStdioCmd = WM_APP + 2;
constexpr UINT kMsgStdioEof = WM_APP + 3;

constexpr double kStaminaMax = 100.0;
constexpr double kStaminaRunDrain = 12.0;
constexpr double kStaminaWalkDrain = 2.8;
constexpr double kStaminaActionDrain = 3.5;
constexpr double kStaminaIdleRecover = 16.0;
constexpr double kStaminaSleepRecover = 22.0;
constexpr double kStaminaRestRecover = 22.0;
constexpr double kStaminaRecoverThreshold = 92.0;
constexpr double kStaminaMinRestSec = 2.5;
constexpr double kBellyPantHz = 1.15;

enum class Mode { Work, Play, Paused };
enum class AgentState { Idle, Thinking, Streaming, ToolRunning, WaitingApproval, Completed, Error };
enum class RoamState { Inactive, Walk, Pause, Sleep, Wake, Exhausted, ExhaustedWake };
enum class PauseAction { Look, Sit, Stretch, Roll, Lick, LieDown };

struct CoatBehavior {
    bool hasCustomRoam;
    double runChance;
    double walkSpeed;
    double runSpeed;
    double maxStepDist; // <= 0 means unrestricted
    double pauseMinSec;
    double pauseMaxSec;
    int pauseActionCount;
    PauseAction pauseActions[6];
    double sleepAfterSec;
    double sleepMinSec;
    double sleepMaxSec;
    bool playWalkOnly;
    double playMaxChaseSpeed;
    double staminaDrainScale;
    double staminaRecoverScale;
};

constexpr int kCoatYuanbao = 8;
constexpr int kCoatWubai = 9;
static_assert(kBellyPantClips[kCoatYuanbao].count == 12 && kBellyPantClips[kCoatWubai].count == 12);

constexpr CoatBehavior kDefaultBehavior{
    false, 0.25, 115.0, 265.0, 0.0, 6.0, 15.0, 5,
    {PauseAction::Look, PauseAction::Sit, PauseAction::Stretch, PauseAction::Roll, PauseAction::Lick, PauseAction::Sit},
    45.0, 90.0, 180.0,
    false, 0.0, 1.0, 1.2
};

constexpr CoatBehavior kYuanbaoBehavior{
    true, 0.05, 72.0, 215.0, 145.0, 14.0, 28.0, 6,
    {PauseAction::LieDown, PauseAction::LieDown, PauseAction::Roll, PauseAction::Roll, PauseAction::Sit, PauseAction::Look},
    16.0, 150.0, 260.0,
    true, 95.0, 4.5, 0.85
};

constexpr CoatBehavior kWubaiBehavior{
    true, 0.35, 98.0, 245.0, 230.0, 8.0, 16.0, 5,
    {PauseAction::Roll, PauseAction::Stretch, PauseAction::Look, PauseAction::Sit, PauseAction::LieDown},
    36.0, 90.0, 160.0,
    false, 240.0, 2.6, 1.0
};

inline const CoatBehavior& behaviorForCoat(int coatIndex) {
    if (coatIndex == kCoatWubai) return kWubaiBehavior;
    return coatIndex == kCoatYuanbao ? kYuanbaoBehavior : kDefaultBehavior;
}

struct PetSpec {
    const char* id;
    const wchar_t* label;
};

constexpr PetSpec kPetCatalog[kCoatCount] = {
    {"black",     L"黑猫"},
    {"orange",    L"橘猫"},
    {"dog",       L"棕小狗"},
    {"pug",       L"巴哥犬"},
    {"dachshund", L"腊肠犬"},
    {"hamster",   L"金丝熊仓鼠"},
    {"rabbit",    L"灰兔子"},
    {"cola",      L"美短·可乐"},
    {"yuanbao",   L"英短·元宝"},
    {"wubai",     L"银渐层·五百"},
};
static_assert(kCoatCount == 10, "Expected 10 pets in kCoatCount");

double now() {
    using namespace std::chrono;
    static auto start = steady_clock::now();
    return duration<double>(steady_clock::now() - start).count();
}

const char* modeToString(Mode m) {
    switch (m) {
        case Mode::Work:   return "work";
        case Mode::Play:   return "play";
        case Mode::Paused: return "paused";
    }
    return "work";
}

bool modeFromString(const std::string& s, Mode& out) {
    if (s == "work")   { out = Mode::Work; return true; }
    if (s == "play")   { out = Mode::Play; return true; }
    if (s == "paused") { out = Mode::Paused; return true; }
    return false;
}

bool agentStateFromString(const std::string& s, AgentState& out) {
    if (s == "idle")             { out = AgentState::Idle; return true; }
    if (s == "thinking")         { out = AgentState::Thinking; return true; }
    if (s == "streaming")        { out = AgentState::Streaming; return true; }
    if (s == "tool_running")     { out = AgentState::ToolRunning; return true; }
    if (s == "waiting_approval") { out = AgentState::WaitingApproval; return true; }
    if (s == "completed")        { out = AgentState::Completed; return true; }
    if (s == "error")            { out = AgentState::Error; return true; }
    return false;
}

int coatIndexFromString(const std::string& s) {
    for (int i = 0; i < kCoatCount; ++i) {
        if (s == kCoatNames[i]) return i;
    }
    if (s.size() == 1 && s[0] >= '0' && s[0] < '0' + kCoatCount) {
        return s[0] - '0';
    }
    return -1;
}

std::string jsonEscape(const std::string& s) {
    std::string out;
    out.reserve(s.size() + 2);
    for (unsigned char c : s) {
        switch (c) {
            case '\"': out += "\\\""; break;
            case '\\': out += "\\\\"; break;
            case '\b': out += "\\b"; break;
            case '\f': out += "\\f"; break;
            case '\n': out += "\\n"; break;
            case '\r': out += "\\r"; break;
            case '\t': out += "\\t"; break;
            default:
                if (c < 0x20) {
                    char buf[8];
                    std::snprintf(buf, sizeof(buf), "\\u%04x", c);
                    out += buf;
                } else {
                    out += static_cast<char>(c);
                }
        }
    }
    return out;
}

struct JsonMsg {
    std::string name, itemId;
    unsigned accMask=0;
    bool hasEquipment=false;
    double staminaGain=0;
    double cleanlinessGain=0;
    bool hasCare=false;
    double careHunger=100;
    double careCleanliness=100;
    bool careVibrant=true;
    bool careHungry=false;
    bool careDirty=false;
    bool hasSupplies=false;
    int foodCount=0;
    int careCount=0;
    std::string type;
    bool hasMode = false;
    std::string mode;
    bool hasCoat = false;
    std::string coat;
    bool hasScale = false;
    double scale = 0.78;
    bool hasLowPower = false;
    bool lowPower = false;
    bool hasKeepPointer = false;
    bool keepPointer = false;
    bool hasSoundBubble = false;
    bool soundBubble = true;
    bool hasState = false;
    std::string state;
    bool hasSeq = false;
    std::string seqRaw = "null";
};

class JsonParser {
    const std::string& src;
    size_t pos = 0;

    void skipWs() {
        while (pos < src.size()) {
            char c = src[pos];
            if (c == ' ' || c == '\t' || c == '\r' || c == '\n') ++pos;
            else break;
        }
    }

    static void appendUtf8(std::string& out, uint32_t cp) {
        if (cp <= 0x7F) {
            out += static_cast<char>(cp);
        } else if (cp <= 0x7FF) {
            out += static_cast<char>(0xC0 | (cp >> 6));
            out += static_cast<char>(0x80 | (cp & 0x3F));
        } else if (cp <= 0xFFFF) {
            out += static_cast<char>(0xE0 | (cp >> 12));
            out += static_cast<char>(0x80 | ((cp >> 6) & 0x3F));
            out += static_cast<char>(0x80 | (cp & 0x3F));
        } else if (cp <= 0x10FFFF) {
            out += static_cast<char>(0xF0 | (cp >> 18));
            out += static_cast<char>(0x80 | ((cp >> 12) & 0x3F));
            out += static_cast<char>(0x80 | ((cp >> 6) & 0x3F));
            out += static_cast<char>(0x80 | (cp & 0x3F));
        }
    }

    bool parseHex4(uint32_t& out) {
        if (pos + 4 > src.size()) return false;
        out = 0;
        for (int i = 0; i < 4; ++i) {
            char c = src[pos++];
            out <<= 4;
            if (c >= '0' && c <= '9') out |= static_cast<uint32_t>(c - '0');
            else if (c >= 'a' && c <= 'f') out |= static_cast<uint32_t>(10 + c - 'a');
            else if (c >= 'A' && c <= 'F') out |= static_cast<uint32_t>(10 + c - 'A');
            else return false;
        }
        return true;
    }

    bool parseString(std::string& out) {
        skipWs();
        if (pos >= src.size() || src[pos] != '"') return false;
        ++pos;
        out.clear();
        while (pos < src.size()) {
            char c = src[pos++];
            if (c == '"') return true;
            if (c == '\\') {
                if (pos >= src.size()) return false;
                char e = src[pos++];
                switch (e) {
                    case '"':  out += '"'; break;
                    case '\\': out += '\\'; break;
                    case '/':  out += '/'; break;
                    case 'b':  out += '\b'; break;
                    case 'f':  out += '\f'; break;
                    case 'n':  out += '\n'; break;
                    case 'r':  out += '\r'; break;
                    case 't':  out += '\t'; break;
                    case 'u': {
                        uint32_t cp = 0;
                        if (!parseHex4(cp)) return false;
                        if (cp >= 0xD800 && cp <= 0xDBFF && pos + 2 <= src.size() &&
                            src[pos] == '\\' && src[pos + 1] == 'u') {
                            pos += 2;
                            uint32_t low = 0;
                            if (!parseHex4(low)) return false;
                            if (low >= 0xDC00 && low <= 0xDFFF) {
                                cp = 0x10000 + (((cp - 0xD800) << 10) | (low - 0xDC00));
                            }
                        }
                        appendUtf8(out, cp);
                        break;
                    }
                    default: return false;
                }
            } else {
                out += c;
            }
        }
        return false;
    }

    bool skipValue(size_t& start, size_t& end) {
        skipWs();
        if (pos >= src.size()) return false;
        start = pos;
        char c = src[pos];
        if (c == '"') {
            std::string tmp;
            if (!parseString(tmp)) return false;
            end = pos;
            return true;
        }
        if (c == '{' || c == '[') {
            char open = c;
            char close = c == '{' ? '}' : ']';
            int depth = 0;
            bool inStr = false;
            while (pos < src.size()) {
                char ch = src[pos++];
                if (inStr) {
                    if (ch == '\\' && pos < src.size()) ++pos;
                    else if (ch == '"') inStr = false;
                } else {
                    if (ch == '"') inStr = true;
                    else if (ch == open) ++depth;
                    else if (ch == close) {
                        --depth;
                        if (depth == 0) { end = pos; return true; }
                    }
                }
            }
            return false;
        }
        while (pos < src.size()) {
            char ch = src[pos];
            if (ch == ',' || ch == '}' || ch == ']' || ch == ' ' || ch == '\t' || ch == '\r' || ch == '\n') break;
            ++pos;
        }
        end = pos;
        return end > start;
    }

    static bool parseNumber(const std::string& raw, double& out) {
        char* endPtr = nullptr;
        out = std::strtod(raw.c_str(), &endPtr);
        return endPtr != raw.c_str() && *endPtr == '\0' && std::isfinite(out);
    }

public:
    explicit JsonParser(const std::string& s) : src(s) {}

    bool parse(JsonMsg& msg, int nested=0) {
        skipWs();
        if (pos >= src.size() || src[pos] != '{') return false;
        ++pos;
        skipWs();
        if (pos < src.size() && src[pos] == '}') return true;
        while (pos < src.size()) {
            std::string key;
            if (!parseString(key)) return false;
            skipWs();
            if (pos >= src.size() || src[pos] != ':') return false;
            ++pos;
            size_t vs = 0, ve = 0;
            if (!skipValue(vs, ve)) return false;
            std::string raw = src.substr(vs, ve - vs);
            if (nested == 1) {
                // Last key wins even if a sender repeats a slot.
                if (key=="head") msg.accMask &= ~3u;
                if (key=="eyes") msg.accMask &= ~4u;
                if (key=="neck") msg.accMask &= ~24u;
                if (key=="head" && raw=="\"santaHat\"") msg.accMask |= 1;
                if (key=="head" && raw=="\"crown\"") msg.accMask |= 2;
                if (key=="eyes" && raw=="\"sunglasses\"") msg.accMask |= 4;
                if (key=="neck" && raw=="\"bowtie\"") msg.accMask |= 8;
                if (key=="neck" && raw=="\"scarf\"") msg.accMask |= 16;
            } else if (nested == 2) {
                double val = 0;
                if (key == "hunger" && parseNumber(raw, val)) msg.careHunger = val;
                else if (key == "cleanliness" && parseNumber(raw, val)) msg.careCleanliness = val;
                else if (key == "vibrant") msg.careVibrant = (raw == "true");
                else if (key == "hungry") msg.careHungry = (raw == "true");
                else if (key == "dirty") msg.careDirty = (raw == "true");
            } else if (nested == 3) {
                double val = 0;
                if (key == "foodCount" && parseNumber(raw, val)) msg.foodCount = std::max(0, static_cast<int>(std::llround(val)));
                else if (key == "careCount" && parseNumber(raw, val)) msg.careCount = std::max(0, static_cast<int>(std::llround(val)));
            } else if (key == "equipped") {
                JsonMsg equipment;
                msg.hasEquipment = JsonParser(raw).parse(equipment, 1);
                msg.accMask = equipment.accMask;
            } else if (key == "care") {
                JsonMsg careObj;
                if (JsonParser(raw).parse(careObj, 2)) {
                    msg.hasCare = true;
                    msg.careHunger = careObj.careHunger;
                    msg.careCleanliness = careObj.careCleanliness;
                    msg.careVibrant = careObj.careVibrant;
                    msg.careHungry = careObj.careHungry;
                    msg.careDirty = careObj.careDirty;
                }
            } else if (key == "supplies") {
                JsonMsg supObj;
                if (JsonParser(raw).parse(supObj, 3)) {
                    msg.hasSupplies = true;
                    msg.foodCount = supObj.foodCount;
                    msg.careCount = supObj.careCount;
                }
            } else if (key == "name" || key == "itemId") {
                JsonParser(raw).parseString(key=="name"?msg.name:msg.itemId);
            } else if (key == "staminaGain") {
                if (!parseNumber(raw,msg.staminaGain)) return false;
            } else if (key == "cleanlinessGain") {
                if (!parseNumber(raw,msg.cleanlinessGain)) return false;
            } else if (key == "type" && raw.size() >= 2 && raw.front() == '"') {
                JsonParser sp(raw);
                sp.parseString(msg.type);
            } else if (key == "mode" && raw.size() >= 2 && raw.front() == '"') {
                JsonParser sp(raw);
                msg.hasMode = sp.parseString(msg.mode);
            } else if (key == "coat" && raw.size() >= 2 && raw.front() == '"') {
                JsonParser sp(raw);
                msg.hasCoat = sp.parseString(msg.coat);
            } else if (key == "state" && raw.size() >= 2 && raw.front() == '"') {
                JsonParser sp(raw);
                msg.hasState = sp.parseString(msg.state);
            } else if (key == "scale") {
                double val = 0;
                if (parseNumber(raw, val)) {
                    msg.hasScale = true;
                    msg.scale = val;
                }
            } else if (key == "lowPower") {
                if (raw == "true") { msg.hasLowPower = true; msg.lowPower = true; }
                else if (raw == "false") { msg.hasLowPower = true; msg.lowPower = false; }
            } else if (key == "keepPointer") {
                if (raw == "true") { msg.hasKeepPointer = true; msg.keepPointer = true; }
                else if (raw == "false") { msg.hasKeepPointer = true; msg.keepPointer = false; }
            } else if (key == "soundBubble") {
                if (raw == "true") { msg.hasSoundBubble = true; msg.soundBubble = true; }
                else if (raw == "false") { msg.hasSoundBubble = true; msg.soundBubble = false; }
            } else if (key == "seq") {
                msg.hasSeq = true;
                msg.seqRaw = raw;
            }
            skipWs();
            if (pos >= src.size()) return false;
            if (src[pos] == '}') return true;
            if (src[pos] != ',') return false;
            ++pos;
        }
        return false;
    }
};

struct IoState {
    std::mutex inboxMu;
    std::deque<std::string> inbox;
    std::mutex stdoutMu;
    std::mutex laserMu;
    Laser* boundLaser = nullptr;
    HANDLE outHandle = INVALID_HANDLE_VALUE;
    std::atomic<HWND> controlHwnd{nullptr};
    std::atomic<bool> quitFlag{false};
    std::atomic<bool> cleanExitDone{false};
    std::atomic<bool> shuttingDown{false};

    void bindLaser(Laser* l) {
        std::lock_guard<std::mutex> lock(laserMu);
        boundLaser = l;
    }

    void unbindControlAndLaser() {
        std::lock_guard<std::mutex> lock(laserMu);
        boundLaser = nullptr;
        controlHwnd.store(nullptr);
    }

    void writeLine(const std::string& json) {
        if (outHandle == INVALID_HANDLE_VALUE || outHandle == nullptr) return;
        std::string line = json + "\n";
        std::lock_guard<std::mutex> lock(stdoutMu);
        const char* ptr = line.data();
        DWORD remaining = static_cast<DWORD>(line.size());
        while (remaining > 0) {
            DWORD written = 0;
            if (!WriteFile(outHandle, ptr, remaining, &written, nullptr) || written == 0) {
                break;
            }
            ptr += written;
            remaining -= written;
        }
    }

    void restoreCursorNow() {
        std::lock_guard<std::mutex> lock(laserMu);
        if (boundLaser) {
            boundLaser->emergencyRestore();
        }
    }
};

static void stdinReaderLoop(std::shared_ptr<IoState> io, HANDLE inHandle) {
    if (inHandle == INVALID_HANDLE_VALUE || inHandle == nullptr) {
        if (!io->shuttingDown.load()) {
            io->restoreCursorNow();
            io->quitFlag.store(true);
            if (HWND w = io->controlHwnd.load()) PostMessage(w, kMsgStdioEof, 0, 0);
        }
        return;
    }

    constexpr size_t kMaxStdioLineBytes = 65536;
    std::string pending;
    bool discardingOversizedLine = false;
    char buf[4096];
    for (;;) {
        DWORD bytesRead = 0;
        BOOL ok = ReadFile(inHandle, buf, sizeof(buf), &bytesRead, nullptr);
        if (ok && bytesRead > 0) {
            size_t offset = 0;
            size_t total = static_cast<size_t>(bytesRead);
            while (offset < total) {
                if (discardingOversizedLine) {
                    const void* nlPtr = std::memchr(buf + offset, '\n', total - offset);
                    if (!nlPtr) break;
                    discardingOversizedLine = false;
                    offset = static_cast<const char*>(nlPtr) - buf + 1;
                    continue;
                }
                const void* nlPtr = std::memchr(buf + offset, '\n', total - offset);
                if (nlPtr) {
                    size_t nl = static_cast<size_t>(static_cast<const char*>(nlPtr) - buf);
                    size_t partLen = nl - offset;
                    if (pending.size() + partLen <= kMaxStdioLineBytes) {
                        pending.append(buf + offset, partLen);
                        if (!pending.empty() && pending.back() == '\r') pending.pop_back();
                        if (!pending.empty()) {
                            {
                                std::lock_guard<std::mutex> lock(io->inboxMu);
                                io->inbox.push_back(std::move(pending));
                            }
                            if (HWND w = io->controlHwnd.load()) PostMessage(w, kMsgStdioCmd, 0, 0);
                        }
                    }
                    pending.clear();
                    offset = nl + 1;
                } else {
                    size_t partLen = total - offset;
                    if (pending.size() + partLen > kMaxStdioLineBytes) {
                        pending.clear();
                        pending.shrink_to_fit();
                        discardingOversizedLine = true;
                    } else {
                        pending.append(buf + offset, partLen);
                    }
                    offset = total;
                }
            }
        } else {
            // EOF, broken pipe, or read error: restore system cursor immediately and exit <50ms.
            if (io->shuttingDown.load()) return;
            io->restoreCursorNow();
            io->quitFlag.store(true);
            if (HWND w = io->controlHwnd.load()) PostMessage(w, kMsgStdioEof, 0, 0);
            for (int i = 0; i < 17; ++i) {
                if (io->cleanExitDone.load() || io->shuttingDown.load()) return;
                Sleep(2);
            }
            if (!io->cleanExitDone.load() && !io->shuttingDown.load()) {
                io->restoreCursorNow();
                ExitProcess(0);
            }
            return;
        }
    }
}

struct Pet {
    Atlas atlas;
    Layer cat, yarn;
    HMONITOR screen = nullptr;
    RECT area{};
    RECT workArea{};
    double dpi = 1.0, x = 0.0, y = 0.0, angle = -kPi / 4.0, phase = 0.0;
    double lastMove = 0.0, actionTime = -10.0, duration = 0.0;
    double ballX = 0.0, ballY = 0.0, vx = 0.0, vy = 0.0, spin = 0.0, released = -10.0;
    double wake = -10.0, lastTurn = -10.0;
    int direction = 0, turns = 0;
    int size = 78;
    int coatIndex = 0;
    bool drag = false;
    bool workDragging = false;
    double workDragVx = 0.0, workDragPhase = 0.0, workDragLastX = 0.0;
    POINT last{};
    Clip action{};

    // Work mode Agent & roaming state
    AgentState agentState = AgentState::Idle;
    AgentState effectiveState = AgentState::Idle;
    std::string agentSeqRaw = "null";
    bool alertAcked = false;
    double alertCycleTime = 0.0;
    double transientRemaining = 0.0;
    double petPurrRemaining = 0.0;
    double workTimer = 0.0;

    // Tool-running yarn animation state
    bool toolYarnActive = false;
    bool toolGrabPhase = true;
    double toolPhaseTimer = 0.0;
    double toolPawTimer = 0.0;
    int toolPawSide = 0;
    double toolBallX = 0.0, toolBallY = 0.0, toolBallVx = 0.0, toolBallVy = 0.0;
    double toolBallSpin = 0.0;

    // Idle autonomous roam state (aligned with Resources/roam.js)
    std::mt19937 rng{std::random_device{}()};
    RoamState roamState = RoamState::Inactive;
    PauseAction pauseAction = PauseAction::Sit;
    double idleSeconds = 0.0;
    double sleepSeconds = 0.0;
    double wakeSeconds = 0.0;
    double roamElapsed = 0.0;
    double pauseDuration = 6.0;
    double sleepDuration = 120.0;
    double roamTargetX = 0.0, roamTargetY = 0.0;
    double roamSpeed = 115.0;
    double roamMaxWalkSec = 10.0;
    bool roamRunning = false;
    int roamLickStage = 0;
    int roamLookPhase = 0;

    // Unified 0..100 stamina pool shared across play and on-duty work modes.
    double stamina = kStaminaMax;
    bool careHungry = false;
    bool careDirty = false;
    bool careVibrant = true;
    int foodCount = 0;
    int careCount = 0;
    double feast = 0;
    bool richSnack = false;
    double careAnim = 0.0;
    double careDuration = 3.2;
    bool careIsBath = false;
    bool renderFeast(double dt, double scale) {
        if (feast<=0) return false;
        feast=std::max(0.,feast-dt);
        cat.show(atlas,coatFrame(richSnack ? black_purr360 : black_sit, -kPi/4, 1-feast/3.2),scale/kBakeScale,x,y);
        yarn.hide();
        return true;
    }
    bool renderCare(double dt, double scale) {
        if (careAnim <= 0.0) return false;
        careAnim = std::max(0.0, careAnim - dt);
        double elapsed = careDuration - careAnim;
        Clip clip = careIsBath ? black_purr360 : (elapsed < 1.28 ? black_roll : black_sit);
        double prog = careIsBath
            ? std::clamp(elapsed / careDuration, 0.0, 0.999)
            : (elapsed < 1.28 ? std::fmod(elapsed / 0.64, 1.0) : std::fmod((elapsed - 1.28) / 4.0, 1.0));
        cat.show(atlas, coatFrame(clip, -kPi / 4.0, prog), scale / kBakeScale, x, y);
        yarn.hide();
        return true;
    }
    bool playResting = false;
    bool playWaking = false;
    double playRestElapsed = 0.0;
    double roamRestElapsed = 0.0;
    double playWakeRemaining = 0.0;
    double playGuideX = 0.0;
    double playGuideY = 0.0;
    bool playGuideAnchored = false;
    bool playSettling = false;
    double playQuietSec = 0.0;
    double orbitAngle = 0.0;
    double orbitStart = -10.0;
    double orbitPath = 0.0;
    double orbitCenterX = 0.0;
    double orbitCenterY = 0.0;
    double orbitPrevTheta = 0.0;
    double orbitLastMove = -10.0;
    bool orbitHasPrev = false;
    int turnAxisYDir = 0;
    int turnsY = 0;
    double lastTurnY = -10.0;

    bool hasBellyPant() const {
        return coatIndex >= 0 && coatIndex < kCoatCount && kBellyPantClips[coatIndex].count > 0;
    }

    void stepStamina(double dt, double baseRate, bool isDrain, bool preventExhaust = false) {
        const CoatBehavior& b = behavior();
        const double rawDt = std::max(0.0, dt);
        const double effDt = isDrain ? std::min(rawDt, 0.1) : rawDt;
        const double scaled = isDrain ? (-baseRate * b.staminaDrainScale) : (baseRate * b.staminaRecoverScale);
        const double floorVal = preventExhaust ? std::min(stamina, 5.0) : 0.0;
        stamina = std::clamp(stamina + scaled * effDt, floorVal, kStaminaMax);
    }

    bool staminaReadyToWake(double elapsedSec) const {
        return stamina >= kStaminaRecoverThreshold && elapsedSec >= kStaminaMinRestSec;
    }

    double randUnit() {
        return std::uniform_real_distribution<double>(0.0, 1.0)(rng);
    }

    double drawRange(double lo, double hi) {
        return lo + randUnit() * std::max(0.0, hi - lo);
    }

    const CoatBehavior& behavior() const {
        return behaviorForCoat(coatIndex);
    }

    void resetPlayPacer() {
        stamina = kStaminaMax;
        playResting = false;
        playWaking = false;
        playRestElapsed = 0.0;
        roamRestElapsed = 0.0;
        playWakeRemaining = 0.0;
        playGuideX = x;
        playGuideY = y;
        playGuideAnchored = false;
        playSettling = false;
        playQuietSec = 0.0;
        turns = 0;
        direction = 0;
        lastTurn = -10.0;
        turnAxisYDir = 0;
        turnsY = 0;
        lastTurnY = -10.0;
        orbitAngle = 0.0;
        orbitStart = -10.0;
        orbitPath = 0.0;
        orbitCenterX = 0.0;
        orbitCenterY = 0.0;
        orbitPrevTheta = 0.0;
        orbitLastMove = -10.0;
        orbitHasPrev = false;
    }

    void setCoatIndex(int nextIdx) {
        if (nextIdx < 0 || nextIdx >= kCoatCount || nextIdx == coatIndex) return;
        coatIndex = nextIdx;
        cat.accMask = 0;
        feast = 0;
        careAnim = 0.0;
        careHungry = false;
        careDirty = false;
        careVibrant = true;
        foodCount = 0;
        careCount = 0;
        resetPlayPacer();
        suspendRoam(true);
    }

    double currentScale() const {
        return dpi * size / 100.0;
    }

    void play(Clip clip, double seconds, double t) {
        action = clip;
        duration = seconds;
        actionTime = t;
        lastMove = t;
        wake = -10.0;
    }

    void drop(double t) {
        if (!drag) return;
        drag = false;
        released = t;
        lastMove = t;
    }

    static int frame(Clip c, double yaw, double progress) {
        int d = (static_cast<int>(std::round(yaw * c.dirs / kTau)) % c.dirs + c.dirs) % c.dirs;
        int f = std::clamp(static_cast<int>(progress * c.count), 0, c.count - 1);
        return c.first + d * c.count + f;
    }

    int coatFrame(Clip base, double yaw, double progress) const {
        return kCoatOffsets[coatIndex] + frame(base, yaw, progress);
    }

    bool updateMonitor(POINT p) {
        auto monitor = MonitorFromPoint(p, MONITOR_DEFAULTTONEAREST);
        bool changed = monitor != screen;
        if (changed) {
            screen = monitor;
            MONITORINFO info{};
            info.cbSize = sizeof(info);
            GetMonitorInfo(screen, &info);
            area = info.rcMonitor;
            workArea = info.rcWork;
            UINT a = 96, b = 96;
            if (FAILED(GetDpiForMonitor(screen, MDT_EFFECTIVE_DPI, &a, &b))) {
                a = 96;
            }
            dpi = a / 96.0;
        }
        return changed;
    }

    void computeSafeBounds(double s, double& minX, double& maxX, double& minY, double& maxY) const {
        double w = std::max(120.0, static_cast<double>(workArea.right - workArea.left));
        double h = std::max(120.0, static_cast<double>(workArea.bottom - workArea.top));
        double mx = std::min(std::max(70.0 * dpi, 90.0 * s), w * 0.15);
        double mt = std::min(std::max(95.0 * dpi, 120.0 * s), h * 0.20);
        double mb = std::min(std::max(55.0 * dpi, 75.0 * s), h * 0.20);
        minX = workArea.left + mx;
        maxX = std::max(minX, workArea.right - mx);
        minY = workArea.top + mt;
        maxY = std::max(minY, workArea.bottom - mb);
    }

    void ensureWorkPosition() {
        if (!screen) {
            POINT p{};
            if (!GetCursorPos(&p)) { p.x = 640; p.y = 400; }
            updateMonitor(p);
            double s = currentScale();
            double minX = 0, maxX = 0, minY = 0, maxY = 0;
            computeSafeBounds(s, minX, maxX, minY, maxY);
            x = minX + (maxX - minX) * 0.78;
            y = minY + (maxY - minY) * 0.76;
            roamTargetX = x;
            roamTargetY = y;
        }
    }

    void suspendRoam(bool resetTimers) {
        roamState = RoamState::Inactive;
        roamElapsed = 0.0;
        roamRestElapsed = 0.0;
        if (resetTimers) {
            idleSeconds = 0.0;
            sleepSeconds = 0.0;
            wakeSeconds = 0.0;
        }
    }

    void pickWaypoint(double s) {
        double minX = 0, maxX = 0, minY = 0, maxY = 0;
        computeSafeBounds(s, minX, maxX, minY, maxY);
        const CoatBehavior& b = behavior();
        double tx = x, ty = y, dist = 0.0;
        if (b.maxStepDist > 0.0) {
            double maxStep = b.maxStepDist * dpi;
            roamRunning = randUnit() < b.runChance;
            double minStep = std::min((roamRunning ? 105.0 : 48.0) * dpi, maxStep * 0.75);
            double minAccept = std::min(36.0 * dpi, maxStep * 0.30);
            for (int i = 0; i < 8; ++i) {
                double theta = randUnit() * kTau;
                double r = minStep + randUnit() * std::max(0.0, maxStep - minStep);
                tx = std::clamp(x + std::cos(theta) * r, minX, maxX);
                ty = std::clamp(y + std::sin(theta) * r, minY, maxY);
                dist = std::hypot(tx - x, ty - y);
                if (dist >= minAccept && dist <= maxStep + 1e-6) break;
            }
            roamTargetX = tx;
            roamTargetY = ty;
            roamSpeed = (roamRunning ? b.runSpeed : b.walkSpeed) * s;
        } else {
            double minDist = std::min(180.0 * dpi, (maxX - minX) * 0.30);
            for (int i = 0; i < 8; ++i) {
                tx = minX + randUnit() * (maxX - minX);
                ty = minY + randUnit() * (maxY - minY);
                dist = std::hypot(tx - x, ty - y);
                if (dist >= minDist) break;
            }
            roamTargetX = std::clamp(tx, minX, maxX);
            roamTargetY = std::clamp(ty, minY, maxY);
            dist = std::hypot(roamTargetX - x, roamTargetY - y);
            roamRunning = dist > 320.0 * dpi && randUnit() < b.runChance;
            roamSpeed = (roamRunning ? b.runSpeed : b.walkSpeed) * s;
        }
        roamMaxWalkSec = std::max(3.0, dist / std::max(40.0 * dpi, roamSpeed) + 3.5);
        roamState = RoamState::Walk;
        roamElapsed = 0.0;
    }

    void enterPause(double customMin = -1.0, double customMax = -1.0) {
        const CoatBehavior& b = behavior();
        double minSec = customMin >= 0.0 ? customMin : b.pauseMinSec;
        double maxSec = customMax >= 0.0 ? customMax : b.pauseMaxSec;
        roamState = RoamState::Pause;
        roamElapsed = 0.0;
        pauseDuration = minSec + randUnit() * std::max(0.0, maxSec - minSec);
        int idx = std::min(b.pauseActionCount - 1, static_cast<int>(randUnit() * b.pauseActionCount));
        pauseAction = b.pauseActions[idx];
        roamLickStage = 0;
        roamLookPhase = 0;
    }

    void enterSleep() {
        const CoatBehavior& b = behavior();
        bool alreadyDown = (roamState == RoamState::Pause && pauseAction == PauseAction::LieDown);
        double prevElapsed = roamElapsed;
        roamState = RoamState::Sleep;
        roamElapsed = 0.0;
        sleepSeconds = alreadyDown ? std::min(2.1, prevElapsed) : 0.0;
        sleepDuration = drawRange(b.sleepMinSec, b.sleepMaxSec);
    }

    void enterWake() {
        roamState = RoamState::Wake;
        roamElapsed = 0.0;
        wakeSeconds = 0.0;
    }

    void applyAgentState(AgentState next, bool hasSeq, const std::string& seqRaw) {
        bool changed = (next != agentState) || (hasSeq && seqRaw != agentSeqRaw);
        agentState = next;
        effectiveState = next;
        if (hasSeq) agentSeqRaw = seqRaw;
        if (next == AgentState::WaitingApproval && changed) {
            alertAcked = false;
            alertCycleTime = 0.0;
        }
        transientRemaining = 0.0;
        workTimer = 0.0;
        suspendRoam(true);
        if (next == AgentState::Error) {
            transientRemaining = 3.6;
        } else if (next == AgentState::Completed) {
            transientRemaining = 2.6;
        } else if (next == AgentState::ToolRunning) {
            ensureWorkPosition();
            double s = currentScale();
            toolYarnActive = true;
            toolGrabPhase = true;
            toolPhaseTimer = 1.4;
            toolPawTimer = 0.75;
            toolBallX = x + 36.0 * s * std::sin(angle);
            toolBallY = y + 36.0 * s * kElevSin * std::cos(angle);
            toolBallVx = toolBallVy = 0.0;
        }
        if (next != AgentState::ToolRunning) {
            toolYarnActive = false;
        }
    }

    void beginWorkDrag(POINT p) {
        updateMonitor(p);
        double s = currentScale();
        suspendRoam(true);
        toolYarnActive = false;
        petPurrRemaining = 0.0;
        workDragging = true;
        workDragPhase = 0.0;
        workDragLastX = static_cast<double>(p.x);
        workDragVx = 0.0;
        x = static_cast<double>(p.x);
        y = static_cast<double>(p.y) + 46.0 * s;
    }

    void moveWorkDrag(POINT p) {
        if (!workDragging) return;
        updateMonitor(p);
        double s = currentScale();
        double px = static_cast<double>(p.x);
        workDragVx = (px - workDragLastX) * 60.0;
        workDragLastX = px;
        x = px;
        y = static_cast<double>(p.y) + 46.0 * s;
    }

    void endWorkDrag(POINT p) {
        if (!workDragging) return;
        workDragging = false;
        updateMonitor(p);
        double s = currentScale();
        double minX = 0, maxX = 0, minY = 0, maxY = 0;
        computeSafeBounds(s, minX, maxX, minY, maxY);
        x = std::clamp(static_cast<double>(p.x), minX, maxX);
        y = std::clamp(static_cast<double>(p.y) + 46.0 * s, minY, maxY);
        suspendRoam(true);
        if (effectiveState == AgentState::ToolRunning) {
            toolYarnActive = true;
            toolGrabPhase = true;
            toolPhaseTimer = 1.4;
            toolBallX = x + 36.0 * s * std::sin(angle);
            toolBallY = y + 36.0 * s * kElevSin * std::cos(angle);
            toolBallVx = toolBallVy = 0.0;
        }
    }

    struct PlayStepResult {
        Clip clip = black_idle;
        double progress = 0.0;
        double hz = 60.0;
    };

    PlayStepResult stepPlayState(POINT p, double t, double dt, double s) {
        const CoatBehavior& beh = behavior();
        const double rawDt = std::clamp(dt, 0.001, 0.1);
        const double moveDt = std::clamp(dt, 0.001, 0.05);

        if (drag && (playResting || playWaking)) {
            playResting = false;
            playWaking = false;
            playWakeRemaining = 0.0;
            playRestElapsed = 0.0;
            stamina = std::max(stamina, 15.0);
            playGuideX = x;
            playGuideY = y;
            playGuideAnchored = true;
            playSettling = false;
            playQuietSec = 0.0;
            lastMove = t;
        }

        if (playResting) {
            last = p;
            playRestElapsed += rawDt;
            stepStamina(rawDt, kStaminaRestRecover, false);
            Clip clip = black_lieDown;
            double progress = 0.0;
            double hz = 15.0;
            if (t - actionTime < duration) {
                clip = action;
                progress = (t - actionTime) / duration;
                hz = 60.0;
            } else if (hasBellyPant()) {
                clip = kBellyPantClips[coatIndex];
                progress = std::fmod(playRestElapsed * kBellyPantHz, 1.0);
                hz = 15.0;
            } else {
                clip = black_lieDown;
                progress = std::clamp(playRestElapsed / 2.1, 0.0, 0.90);
                hz = playRestElapsed < 2.1 ? 20.0 : 12.0;
            }
            if (staminaReadyToWake(playRestElapsed)) {
                playResting = false;
                playWaking = true;
                playWakeRemaining = 0.35;
                hz = 60.0;
            }
            return PlayStepResult{clip, progress, hz};
        }

        if (playWaking) {
            last = p;
            playWakeRemaining -= rawDt;
            stepStamina(rawDt, kStaminaIdleRecover, false);
            Clip clip = black_wake;
            double progress = std::clamp(1.0 - playWakeRemaining / 0.35, 0.0, 0.999);
            if (playWakeRemaining <= 0.0) {
                playWaking = false;
                playWakeRemaining = 0.0;
                playGuideX = x;
                playGuideY = y;
                playGuideAnchored = true;
                playSettling = false;
                playQuietSec = 0.0;
                lastMove = t;
            }
            return PlayStepResult{clip, progress, 60.0};
        }

        Clip clip = black_idle;
        double progress = std::fmod(t / 4.0, 1.0);
        double hz = 60.0;

        // Raw-cursor shake & circular orbit dizzy detection runs uniformly for ALL 10 coats
        // (including yuanbao and wubai) before any PlayPacer speed-capped chasing.
        const double rawDx = static_cast<double>(p.x - last.x);
        const double rawDy = static_cast<double>(p.y - last.y);
        bool isSpinFall = (t - actionTime < duration) && (action.first == black_spinFall.first);
        if (!drag && !isSpinFall) {
            bool triggeredDizzy = false;
            if (std::abs(rawDx) > 6.0 * dpi) {
                int sign = rawDx > 0 ? 1 : -1;
                if (sign != direction) {
                    turns = t - lastTurn < 0.22 ? turns + 1 : 1;
                    direction = sign;
                    lastTurn = t;
                    if (turns >= 6 && t - actionTime > 2.0) triggeredDizzy = true;
                }
            }
            if (!triggeredDizzy && std::abs(rawDy) > 6.0 * dpi) {
                int signY = rawDy > 0 ? 1 : -1;
                if (signY != turnAxisYDir) {
                    turnsY = t - lastTurnY < 0.22 ? turnsY + 1 : 1;
                    turnAxisYDir = signY;
                    lastTurnY = t;
                    if (turnsY >= 6 && t - actionTime > 2.0) triggeredDizzy = true;
                }
            }
            if (!triggeredDizzy) {
                const double stepDist = std::hypot(rawDx, rawDy);
                if (stepDist >= 3.0 * dpi) {
                    if (!orbitHasPrev || (t - orbitLastMove > 0.22) || (t - orbitStart > 1.25)) {
                        orbitCenterX = static_cast<double>(p.x);
                        orbitCenterY = static_cast<double>(p.y);
                        orbitStart = t;
                        orbitAngle = 0.0;
                        orbitPath = 0.0;
                        orbitHasPrev = false;
                    }
                    orbitLastMove = t;
                    orbitPath += stepDist;
                    orbitCenterX += (static_cast<double>(p.x) - orbitCenterX) * 0.14;
                    orbitCenterY += (static_cast<double>(p.y) - orbitCenterY) * 0.14;
                    const double rx = static_cast<double>(p.x) - orbitCenterX;
                    const double ry = static_cast<double>(p.y) - orbitCenterY;
                    if (std::hypot(rx, ry) >= 14.0 * dpi) {
                        const double theta = std::atan2(ry, rx);
                        if (orbitHasPrev) {
                            orbitAngle += std::remainder(theta - orbitPrevTheta, kTau);
                        }
                        orbitPrevTheta = theta;
                        orbitHasPrev = true;
                        if (std::abs(orbitAngle) >= 1.8 * kTau && orbitPath >= 420.0 * dpi && t - actionTime > 2.0) {
                            triggeredDizzy = true;
                        }
                    }
                }
            }
            if (triggeredDizzy) {
                play(black_spinFall, 2.2, t);
                turns = turnsY = 0;
                orbitAngle = 0.0;
                orbitPath = 0.0;
                orbitHasPrev = false;
                isSpinFall = true;
            }
        }
        if (isSpinFall) {
            last = p;
            stepStamina(rawDt * 0.35, kStaminaActionDrain, true, true);
            return PlayStepResult{black_spinFall, std::clamp((t - actionTime) / duration, 0.0, 0.999), 60.0};
        }

        if (beh.playMaxChaseSpeed > 0.0) {
            double dx = static_cast<double>(p.x - last.x);
            double dy = static_cast<double>(p.y - last.y);
            last = p;
            if (dx != 0.0 || dy != 0.0) {
                lastMove = t;
                playSettling = false;
                playQuietSec = 0.0;
            }
            if (!playGuideAnchored) {
                playGuideX = x;
                playGuideY = y;
                playGuideAnchored = true;
            }
            double gap = (drag ? 48.0 : 36.0) * s;
            double restTx = std::clamp(p.x - gap * std::sin(-kPi / 4.0), area.left + 32.0 * s, area.right - 32.0 * s);
            double restTy = std::clamp(p.y - gap * 0.42 * std::cos(-kPi / 4.0), area.top + 80.0 * s, area.bottom - 12.0 * s);
            double distToRest = std::hypot(restTx - playGuideX, restTy - playGuideY);
            double pointerQuiet = std::max(0.0, t - lastMove);
            if (drag) {
                playSettling = false;
                playQuietSec = 0.0;
            } else if (pointerQuiet > 0.35 && (playSettling || distToRest <= 2.2 * gap)) {
                playSettling = true;
            }
            double ax = p.x - playGuideX, ay = p.y - playGuideY;
            double dist = std::hypot(ax, ay);
            double desired = angle;
            if (playSettling) {
                desired = -kPi / 4.0;
            } else if (dist > 6.0 * s) {
                desired = std::atan2(ax, ay / 0.55);
            }
            angle = std::remainder(angle + std::clamp(std::remainder(desired - angle, kTau), -10.0 * moveDt, 10.0 * moveDt), kTau);
            double tx = p.x - gap * std::sin(angle);
            double ty = p.y - gap * 0.42 * std::cos(angle);
            tx = std::clamp(tx, area.left + 32.0 * s, area.right - 32.0 * s);
            ty = std::clamp(ty, area.top + 80.0 * s, area.bottom - 12.0 * s);
            double dtx = tx - playGuideX, dty = ty - playGuideY;
            double distToTarget = std::hypot(dtx, dty);
            double maxStep = beh.playMaxChaseSpeed * s * moveDt;
            double moved = 0.0;
            if (distToTarget > 0.5 * s) {
                moved = std::min(distToTarget, maxStep);
                x += (dtx / distToTarget) * moved;
                y += (dty / distToTarget) * moved;
            } else if (distToTarget > 1e-6) {
                double settle = std::min(distToTarget, maxStep);
                x += (dtx / distToTarget) * settle;
                y += (dty / distToTarget) * settle;
            }
            playGuideX = x;
            playGuideY = y;
            double speed = (moveDt > 0.0 ? moved / moveDt : 0.0) / s;
            bool angleSettled = std::abs(std::remainder(angle - (-kPi / 4.0), kTau)) <= 0.05;
            if (drag || t - actionTime < duration || moved > 0.25 * s) {
                playQuietSec = 0.0;
            } else if (playSettling && distToTarget <= 0.5 * s && angleSettled) {
                playQuietSec += rawDt;
            }
            double quiet = playQuietSec;
            if (drag) {
                clip = black_stretch;
                progress = std::fmod(t / 2.8, 1.0);
            } else if (t - actionTime < duration) {
                clip = action;
                progress = (t - actionTime) / duration;
            } else if (speed > 2.5) {
                const bool running = !beh.playWalkOnly && speed > 185.0;
                clip = running ? black_run : black_walk;
                phase = std::fmod(phase + moveDt * (running ? 2.6 : 1.39), 1.0);
                progress = phase;
            } else if (quiet >= 4.4) {
                clip = black_sleep;
                progress = std::fmod((quiet - 4.4) / 3.6, 1.0);
                hz = 10.0;
            } else if (quiet >= 2.3) {
                clip = black_lieDown;
                progress = std::clamp((quiet - 2.3) / 2.1, 0.0, 0.999);
                hz = 20.0;
            } else if (quiet >= 1.1) {
                clip = black_sit;
                progress = std::fmod((quiet - 1.1) / 4.0, 1.0);
                hz = 12.0;
            } else if (quiet > 0.85) {
                hz = 15.0;
            }
        } else {
            double dx = static_cast<double>(p.x - last.x);
            double dy = static_cast<double>(p.y - last.y);
            if (dx != 0.0 || dy != 0.0) {
                if (t - lastMove > 4.4) wake = t;
                lastMove = t;
            }
            last = p;
            double quiet = t - lastMove;
            double ax = p.x - x, ay = p.y - y;
            double dist = std::hypot(ax, ay);
            double desired = angle;
            if (dist > 6.0 * s) desired = std::atan2(ax, ay / 0.55);
            if (quiet > 0.35 && !drag) desired = -kPi / 4.0;
            angle = std::remainder(angle + std::clamp(std::remainder(desired - angle, kTau), -14.0 * dt, 14.0 * dt), kTau);
            double gap = (drag ? 48.0 : 36.0) * s;
            double tx = p.x - gap * std::sin(angle);
            double ty = p.y - gap * 0.42 * std::cos(angle);
            tx = std::clamp(tx, area.left + 32.0 * s, area.right - 32.0 * s);
            ty = std::clamp(ty, area.top + 80.0 * s, area.bottom - 12.0 * s);
            double speed = std::hypot(tx - x, ty - y) / s;
            double follow = 1.0 - std::exp(-dt * (drag ? 28.0 : 15.0));
            x += (tx - x) * follow;
            y += (ty - y) * follow;
            if (speed < 0.3) { x = tx; y = ty; }

            if (drag) {
                clip = black_stretch;
                progress = std::fmod(t / 2.8, 1.0);
            } else if (t - actionTime < duration) {
                clip = action;
                progress = (t - actionTime) / duration;
            } else if (t - wake < 0.32 && speed < 45.0) {
                clip = black_wake;
                progress = (t - wake) / 0.32;
            } else if (quiet >= 4.4) {
                clip = black_sleep;
                progress = std::fmod((quiet - 4.4) / 3.6, 1.0);
                hz = 10.0;
            } else if (quiet >= 2.3) {
                clip = black_lieDown;
                progress = (quiet - 2.3) / 2.1;
                hz = 20.0;
            } else if (quiet >= 1.1) {
                clip = black_sit;
                progress = (quiet - 1.1) / 4.0;
                hz = 12.0;
            } else if (speed > 2.5) {
                clip = speed > 20.0 ? black_run : black_walk;
                phase = std::fmod(phase + dt * (speed > 20.0 ? 2.27 : 1.39), 1.0);
                progress = phase;
            } else if (quiet > 0.85) {
                hz = 15.0;
            }
        }

        const bool isAction = drag || (t - actionTime < duration);
        if (clip.first == black_run.first) {
            stepStamina(rawDt, kStaminaRunDrain, true);
        } else if (clip.first == black_walk.first) {
            stepStamina(rawDt, kStaminaWalkDrain, true);
        } else if (isAction) {
            stepStamina(rawDt, kStaminaActionDrain, true);
        } else if (clip.first == black_lieDown.first || clip.first == black_sleep.first) {
            stepStamina(rawDt, kStaminaSleepRecover, false);
        } else {
            stepStamina(rawDt, kStaminaIdleRecover, false);
        }

        if (!drag && stamina <= 0.0) {
            playResting = true;
            playRestElapsed = 0.0;
            playSettling = false;
            playQuietSec = 0.0;
            if (hasBellyPant()) {
                clip = kBellyPantClips[coatIndex];
                progress = 0.0;
                hz = 15.0;
            } else {
                clip = black_lieDown;
                progress = 0.0;
                hz = 20.0;
            }
        }

        return PlayStepResult{clip, progress, hz};
    }

    double renderPlay(POINT p, double t, double dt) {
        bool changed = updateMonitor(p);
        double s = currentScale();
        if (changed) {
            x = p.x + 36.0 * s;
            y = p.y - 10.0 * s;
            last = p;
            lastMove = t;
            released = -10.0;
            vx = vy = 0.0;
            resetPlayPacer();
            playGuideX = x;
            playGuideY = y;
            playGuideAnchored = true;
        }
        double dx = static_cast<double>(p.x - last.x);
        double dy = static_cast<double>(p.y - last.y);
        if (!drag && renderFeast(dt,s)) {last=p; return kMinInterval;}
        if (!drag && renderCare(dt,s)) {last=p; return kMinInterval;}
        PlayStepResult step = stepPlayState(p, t, dt, s);
        double hz = step.hz;

        cat.show(atlas, coatFrame(step.clip, angle, step.progress), s / kBakeScale, x, y);
        if (drag || t - released < 0.9) {
            if (drag) {
                vx = std::clamp(0.65 * vx + 0.35 * dx / dt, -1100.0 * s, 1100.0 * s);
                vy = std::clamp(0.65 * vy + 0.35 * dy / dt, -1100.0 * s, 1100.0 * s);
                ballX = p.x;
                ballY = p.y + 16.0 * s;
            } else {
                vx *= std::exp(-5.0 * dt);
                vy *= std::exp(-5.0 * dt);
                ballX += vx * dt;
                ballY += vy * dt;
            }
            spin = std::fmod(spin + std::hypot(vx, vy) * dt / (kTau * 17.0 * s), 1.0);
            int alpha = drag ? 255 : static_cast<int>(255.0 * std::min(1.0, (0.9 - t + released) * 2.0));
            yarn.show(atlas, frame(ball, 0.0, spin), s / kBakeScale, ballX, ballY, alpha);
            hz = 60.0;
        } else {
            yarn.hide();
        }
        return 1.0 / hz;
    }

    double renderWork(double dt, bool lowPower, bool soundBubble = true) {
        ensureWorkPosition();
        double s = currentScale();
        if (workDragging) {
            workDragPhase = std::fmod(workDragPhase + dt / 0.9, 1.0);
            workDragVx *= std::exp(-dt / 0.08);
            cat.show(atlas, coatFrame(black_dangling, angle, workDragPhase), s / kBakeScale, x, y);
            yarn.hide();
            return 1.0 / 60.0;
        }

        if (renderFeast(dt,s)) return kMinInterval;
        if (renderCare(dt,s)) return kMinInterval;
        if (petPurrRemaining > 0.0) {
            petPurrRemaining = std::max(0.0, petPurrRemaining - dt);
            double progress = std::clamp((2.6 - petPurrRemaining) / 2.6, 0.0, 0.999);
            cat.show(atlas, coatFrame(black_purr360, -kPi / 4.0, progress), s / kBakeScale, x, y);
            yarn.hide();
            return 1.0 / 60.0;
        }

        Clip clip = black_idle;
        double progress = 0.0;
        double yaw = angle;
        double hz = 60.0;
        bool showToolYarn = false;

        if (effectiveState == AgentState::WaitingApproval) {
            suspendRoam(true);
            yarn.hide();
            yaw = -kPi / 4.0;
            if (!alertAcked) {
                double prevCycle = alertCycleTime;
                alertCycleTime = std::fmod(alertCycleTime + dt, 10.0);
                if (alertCycleTime < prevCycle) {
                    toolPawSide = 1 - toolPawSide;
                }
                if (soundBubble) {
                    if (alertCycleTime < 1.1) {
                        clip = black_meow;
                        progress = alertCycleTime / 1.1;
                        hz = 60.0;
                    } else if (alertCycleTime < 1.52) {
                        clip = toolPawSide == 0 ? black_pawLeft : black_pawRight;
                        progress = (alertCycleTime - 1.1) / 0.42;
                        hz = 60.0;
                    } else {
                        clip = black_sit;
                        progress = std::fmod((alertCycleTime - 1.52) / 4.0, 1.0);
                        hz = 20.0;
                    }
                } else {
                    if (alertCycleTime < 0.35) {
                        clip = black_sit;
                        progress = alertCycleTime / 0.35;
                        hz = 20.0;
                    } else if (alertCycleTime < 0.77) {
                        clip = toolPawSide == 0 ? black_pawLeft : black_pawRight;
                        progress = (alertCycleTime - 0.35) / 0.42;
                        hz = 60.0;
                    } else {
                        clip = black_sit;
                        progress = std::fmod((alertCycleTime - 0.77) / 4.0, 1.0);
                        hz = 20.0;
                    }
                }
            } else {
                workTimer = std::fmod(workTimer + dt, 4.0);
                clip = black_sit;
                progress = workTimer / 4.0;
                hz = 15.0;
            }
        } else if (effectiveState == AgentState::Error) {
            suspendRoam(true);
            double elapsed = 3.6 - transientRemaining;
            transientRemaining -= dt;
            clip = black_spinFall;
            yaw = -kPi / 4.0;
            progress = std::clamp(elapsed / 3.6, 0.0, 0.999);
            hz = 60.0;
            if (transientRemaining <= 0.0) {
                transientRemaining = 0.0;
                effectiveState = AgentState::Idle;
            }
        } else if (effectiveState == AgentState::ToolRunning) {
            suspendRoam(true);
            showToolYarn = true;
            if (!toolYarnActive) {
                toolYarnActive = true;
                toolGrabPhase = true;
                toolPhaseTimer = 1.4;
                toolPawTimer = 0.75;
                toolBallX = x + 36.0 * s * std::sin(angle);
                toolBallY = y + 36.0 * s * kElevSin * std::cos(angle);
                toolBallVx = toolBallVy = 0.0;
            }
            double homeX = std::clamp(x + 36.0 * s * std::sin(angle), workArea.left + 30.0 * dpi, workArea.right - 30.0 * dpi);
            double homeY = std::clamp(y + 36.0 * s * kElevSin * std::cos(angle), workArea.top + 40.0 * dpi, workArea.bottom - 20.0 * dpi);
            toolPhaseTimer -= dt;
            if (toolGrabPhase) {
                workTimer = std::fmod(workTimer + dt / 2.8, 1.0);
                clip = black_stretch;
                progress = workTimer;
                double blend = 1.0 - std::exp(-dt / 0.05);
                toolBallX += (homeX - toolBallX) * blend;
                toolBallY += (homeY - toolBallY) * blend;
                toolBallVx = toolBallVy = 0.0;
                toolBallSpin = std::fmod(toolBallSpin + dt * 0.9, 1.0);
                if (toolPhaseTimer <= 0.0) {
                    toolGrabPhase = false;
                    toolPhaseTimer = 1.8;
                    toolPawTimer = 0.0;
                }
            } else {
                toolPawTimer -= dt;
                if (toolPawTimer <= 0.0) {
                    toolPawTimer = 0.75;
                    toolPawSide = 1 - toolPawSide;
                    double kick = toolPawSide == 0 ? 1.0 : -1.0;
                    toolBallVx += kick * 95.0 * s;
                    toolBallVy += -35.0 * s;
                }
                double pawProgress = std::clamp((0.75 - toolPawTimer) / 0.42, 0.0, 0.999);
                clip = toolPawSide == 0 ? black_pawLeft : black_pawRight;
                progress = pawProgress;
                toolBallVx += (homeX - toolBallX) * 6.0 * dt;
                toolBallVy += (homeY - toolBallY) * 6.0 * dt;
                double damp = std::exp(-3.5 * dt);
                toolBallVx *= damp;
                toolBallVy *= damp;
                toolBallX += toolBallVx * dt;
                toolBallY += toolBallVy * dt;
                toolBallSpin = std::fmod(toolBallSpin + std::hypot(toolBallVx, toolBallVy) * dt / (kTau * 17.0 * s), 1.0);
                if (toolPhaseTimer <= 0.0) {
                    toolGrabPhase = true;
                    toolPhaseTimer = 1.4;
                }
            }
            hz = 60.0;
        } else if (effectiveState == AgentState::Thinking) {
            suspendRoam(true);
            stepStamina(dt, kStaminaIdleRecover, false, true);
            workTimer = std::fmod(workTimer + dt / 3.2, 1.0);
            clip = black_loading;
            yaw = -kPi / 4.0;
            progress = workTimer;
            hz = lowPower ? 30.0 : 45.0;
        } else if (effectiveState == AgentState::Streaming) {
            suspendRoam(true);
            stepStamina(dt, kStaminaIdleRecover, false, true);
            workTimer = std::fmod(workTimer + dt / 4.0, 1.0);
            clip = black_sit;
            yaw = -kPi / 4.0;
            progress = workTimer;
            hz = 20.0;
        } else if (effectiveState == AgentState::Completed) {
            suspendRoam(true);
            stepStamina(dt, kStaminaActionDrain, true, true);
            double elapsed = 2.6 - transientRemaining;
            transientRemaining -= dt;
            clip = black_purr360;
            yaw = -kPi / 4.0;
            progress = std::clamp(elapsed / 2.6, 0.0, 0.999);
            hz = 60.0;
            if (transientRemaining <= 0.0) {
                transientRemaining = 0.0;
                effectiveState = AgentState::Idle;
            }
        } else {
            // P7 Idle: autonomous roam state machine with unified stamina pool
            const CoatBehavior& b = behavior();
            if (roamState == RoamState::Inactive) {
                if (idleSeconds > b.sleepAfterSec) enterSleep();
                else pickWaypoint(s);
            }
            if (roamState == RoamState::Walk) {
                idleSeconds += dt;
                roamElapsed += dt;
                stepStamina(dt, roamRunning ? kStaminaRunDrain : kStaminaWalkDrain, true);
                double dx = roamTargetX - x;
                double dy = roamTargetY - y;
                double dist = std::hypot(dx, dy);
                if (dist > 2.0 * dpi) {
                    double desired = std::atan2(dx, dy / 0.55);
                    angle = std::remainder(angle + std::clamp(std::remainder(desired - angle, kTau), -10.0 * dt, 10.0 * dt), kTau);
                    double step = std::min(dist, roamSpeed * dt);
                    x += (dx / dist) * step;
                    y += (dy / dist) * step;
                }
                clip = roamRunning ? black_run : black_walk;
                phase = std::fmod(phase + dt * (roamRunning ? 2.27 : 1.39), 1.0);
                progress = phase;
                hz = 60.0;
                if (stamina <= 0.0) {
                    roamState = RoamState::Exhausted;
                    roamElapsed = 0.0;
                    roamRestElapsed = 0.0;
                    if (hasBellyPant()) {
                        clip = kBellyPantClips[coatIndex];
                        progress = 0.0;
                        hz = 15.0;
                    } else {
                        clip = black_lieDown;
                        progress = 0.0;
                        hz = 20.0;
                    }
                } else if (dist <= 6.0 * dpi || roamElapsed >= roamMaxWalkSec) {
                    if (idleSeconds > b.sleepAfterSec) enterSleep();
                    else enterPause();
                }
            } else if (roamState == RoamState::Pause) {
                idleSeconds += dt;
                roamElapsed += dt;
                const bool activeAnim = (pauseAction == PauseAction::Roll && roamElapsed < 2.0) ||
                                        (pauseAction == PauseAction::Stretch && roamElapsed < 2.6);
                const bool activeLick = pauseAction == PauseAction::Lick &&
                                        (roamElapsed < 0.42 || (roamElapsed >= 2.4 && roamElapsed < 2.82));
                if (activeAnim || activeLick) {
                    stepStamina(dt, kStaminaActionDrain, true);
                } else if (pauseAction == PauseAction::LieDown) {
                    stepStamina(dt, kStaminaSleepRecover, false);
                } else {
                    stepStamina(dt, kStaminaIdleRecover, false);
                }
                if (stamina <= 0.0) {
                    roamState = RoamState::Exhausted;
                    roamElapsed = 0.0;
                    roamRestElapsed = 0.0;
                    if (hasBellyPant()) {
                        clip = kBellyPantClips[coatIndex];
                        progress = 0.0;
                        hz = 15.0;
                    } else {
                        clip = black_lieDown;
                        progress = 0.0;
                        hz = 20.0;
                    }
                } else if (idleSeconds > b.sleepAfterSec && !activeAnim) {
                    enterSleep();
                } else {
                    if (pauseAction == PauseAction::Look) {
                        int lp = static_cast<int>(roamElapsed / 2.2);
                        if (lp != roamLookPhase && lp >= 1 && lp <= 2) {
                            roamLookPhase = lp;
                        }
                        double lookYaw = roamLookPhase == 1 ? -0.9 : (roamLookPhase == 2 ? 0.45 : -kPi / 4.0);
                        angle = std::remainder(angle + std::clamp(std::remainder(lookYaw - angle, kTau), -6.0 * dt, 6.0 * dt), kTau);
                        clip = black_idle;
                        progress = std::fmod(roamElapsed / 4.0, 1.0);
                        hz = std::fmod(roamElapsed, 2.2) < 0.9 ? 30.0 : 15.0;
                    } else if (pauseAction == PauseAction::Stretch) {
                        if (roamElapsed < 2.6) {
                            clip = black_stretch;
                            progress = std::fmod(roamElapsed / 2.8, 1.0);
                            hz = 60.0;
                        } else {
                            clip = black_sit;
                            yaw = -kPi / 4.0;
                            progress = std::fmod(roamElapsed / 4.0, 1.0);
                            hz = 15.0;
                        }
                    } else if (pauseAction == PauseAction::Roll) {
                        if (roamElapsed < 2.0) {
                            clip = black_roll;
                            progress = std::fmod(roamElapsed / 0.64, 1.0);
                            hz = 60.0;
                        } else {
                            clip = black_sit;
                            yaw = -kPi / 4.0;
                            progress = std::fmod(roamElapsed / 4.0, 1.0);
                            hz = 15.0;
                        }
                    } else if (pauseAction == PauseAction::LieDown) {
                        yaw = -kPi / 4.0;
                        if (roamElapsed < 2.1) {
                            clip = black_lieDown;
                            progress = roamElapsed / 2.1;
                            hz = 20.0;
                        } else {
                            clip = black_sleep;
                            progress = std::fmod((roamElapsed - 2.1) / 3.6, 1.0);
                            hz = 10.0;
                        }
                    } else if (pauseAction == PauseAction::Lick) {
                        if (roamElapsed < 0.42) {
                            clip = black_pawLeft;
                            progress = roamElapsed / 0.42;
                            hz = 60.0;
                        } else if (roamElapsed >= 2.4 && roamElapsed < 2.82) {
                            clip = black_pawRight;
                            progress = (roamElapsed - 2.4) / 0.42;
                            hz = 60.0;
                        } else {
                            clip = black_sit;
                            yaw = -kPi / 4.0;
                            progress = std::fmod(roamElapsed / 4.0, 1.0);
                            hz = 15.0;
                        }
                    } else {
                        clip = black_sit;
                        yaw = -kPi / 4.0;
                        progress = std::fmod(roamElapsed / 4.0, 1.0);
                        hz = 15.0;
                    }
                    if (roamElapsed >= pauseDuration) {
                        if (idleSeconds > b.sleepAfterSec) enterSleep();
                        else pickWaypoint(s);
                    }
                }
            } else if (roamState == RoamState::Exhausted) {
                roamElapsed += dt;
                roamRestElapsed += dt;
                stepStamina(dt, kStaminaRestRecover, false);
                yaw = -kPi / 4.0;
                if (hasBellyPant()) {
                    clip = kBellyPantClips[coatIndex];
                    progress = std::fmod(roamRestElapsed * kBellyPantHz, 1.0);
                    hz = 15.0;
                } else {
                    clip = black_lieDown;
                    progress = std::clamp(roamRestElapsed / 2.1, 0.0, 0.90);
                    hz = roamRestElapsed < 2.1 ? 20.0 : 12.0;
                }
                if (staminaReadyToWake(roamRestElapsed)) {
                    roamState = RoamState::ExhaustedWake;
                    roamElapsed = 0.0;
                    wakeSeconds = 0.0;
                    hz = 60.0;
                }
            } else if (roamState == RoamState::ExhaustedWake) {
                wakeSeconds += dt;
                roamElapsed += dt;
                stepStamina(dt, kStaminaIdleRecover, false);
                clip = black_wake;
                yaw = -kPi / 4.0;
                progress = std::clamp(wakeSeconds / 0.35, 0.0, 0.999);
                hz = 60.0;
                if (wakeSeconds >= 0.35) {
                    pickWaypoint(s);
                }
            } else if (roamState == RoamState::Sleep) {
                sleepSeconds += dt;
                roamElapsed += dt;
                stepStamina(dt, kStaminaSleepRecover, false);
                yaw = -kPi / 4.0;
                if (sleepSeconds < 2.1) {
                    clip = black_lieDown;
                    progress = sleepSeconds / 2.1;
                    hz = 20.0;
                } else {
                    clip = black_sleep;
                    progress = std::fmod((sleepSeconds - 2.1) / 3.6, 1.0);
                    hz = 10.0;
                }
                if (sleepSeconds >= sleepDuration) enterWake();
            } else if (roamState == RoamState::Wake) {
                wakeSeconds += dt;
                roamElapsed += dt;
                stepStamina(dt, kStaminaIdleRecover, false);
                clip = black_wake;
                yaw = -kPi / 4.0;
                progress = std::clamp(wakeSeconds / 2.8, 0.0, 0.999);
                hz = 60.0;
                if (wakeSeconds >= 2.8) {
                    idleSeconds = 0.0;
                    sleepSeconds = 0.0;
                    enterPause(3.0, std::min(6.0, b.pauseMaxSec));
                }
            }
        }

        cat.show(atlas, coatFrame(clip, yaw, progress), s / kBakeScale, x, y);
        if (showToolYarn) {
            yarn.show(atlas, frame(ball, 0.0, toolBallSpin), s / kBakeScale, toolBallX, toolBallY, 255);
        } else {
            yarn.hide();
        }
        return 1.0 / hz;
    }
};

struct App {
    Pet pet;
    Laser laser;
    NOTIFYICONDATA tray{};
    HWND control = nullptr;
    HANDLE timer = nullptr;
    UINT taskbar = RegisterWindowMessage(L"TaskbarCreated");
    std::shared_ptr<IoState> io = std::make_shared<IoState>();
    std::thread stdinThread;

    Mode mode = Mode::Play;
    bool companionStdio = false;
    bool benchmark = false;
    bool lowPower = false;
    bool alwaysKeep = false;
    bool soundBubble = true;
    bool held = false;
    bool catPressed = false;
    bool catDragging = false;
    bool dirty = true;
    bool quit = false;
    bool failed = false;
    POINT down{};
    POINT catDownScreen{};
    double fps = 0.0;
    std::wstring prefs;

    void settings(bool save) {
        if (companionStdio || benchmark) {
            if (!save) mode = benchmark ? Mode::Play : Mode::Work;
            return;
        }
        if (save) {
            std::ofstream file(prefs.c_str());
            if (!file) return;
            file << kCoatNames[pet.coatIndex] << "\n"
                 << pet.size << "\n"
                 << "mode=" << modeToString(mode) << "\n"
                 << "lowPower=" << (lowPower ? 1 : 0) << "\n"
                 << "keepPointer=" << (alwaysKeep ? 1 : 0) << "\n";
            return;
        }
        std::ifstream file(prefs.c_str());
        std::string coatLine;
        bool hasMode = false;
        if (file >> coatLine) {
            int idx = coatIndexFromString(coatLine);
            if (idx >= 0) pet.coatIndex = idx;
            int s = 78;
            if (file >> s) {
                if (s == 55 || s == 78 || s == 116) pet.size = s;
            }
            std::string extra;
            while (file >> extra) {
                if (extra.rfind("mode=", 0) == 0) {
                    Mode m = Mode::Play;
                    if (modeFromString(extra.substr(5), m)) {
                        mode = m;
                        hasMode = true;
                    }
                } else if (extra.rfind("lowPower=", 0) == 0) {
                    std::string v = extra.substr(9);
                    lowPower = (v == "1" || v == "true");
                } else if (extra.rfind("keepPointer=", 0) == 0) {
                    std::string v = extra.substr(12);
                    alwaysKeep = (v == "1" || v == "true");
                }
            }
        }
        if (!hasMode) mode = Mode::Play;
    }

    void emitConfigChanged() {
        if (!companionStdio) return;
        char buf[256];
        std::snprintf(
            buf,
            sizeof(buf),
            "{\"type\":\"config_changed\",\"mode\":\"%s\",\"coat\":\"%s\",\"scale\":%.2f,\"lowPower\":%s,\"soundBubble\":%s}",
            modeToString(mode),
            kCoatNames[pet.coatIndex],
            pet.size / 100.0,
            lowPower ? "true" : "false",
            soundBubble ? "true" : "false"
        );
        io->writeLine(buf);
    }

    void emitAckAlert() {
        if (!companionStdio) return;
        std::string seq = pet.agentSeqRaw.empty() ? "null" : pet.agentSeqRaw;
        io->writeLine("{\"type\":\"ack_alert\",\"seq\":" + seq + "}");
    }

    void emitQuickAction(const char* action) {
        if (!companionStdio || !action) return;
        io->writeLine(std::string("{\"type\":\"quick_action\",\"action\":\"") + action + "\"}");
    }

    void emitReady() {
        if (!companionStdio) return;
        std::string line = std::string("{\"type\":\"ready\",\"platform\":\"win32\",\"arch\":\"x64\",\"cursorMode\":\"")
            + laser.cursorMode() + "\"}";
        io->writeLine(line);
    }

    void emitStats(double curFps, double worstMs) {
        if (!companionStdio) return;
        char buf[160];
        std::snprintf(buf, sizeof(buf), "{\"type\":\"stats\",\"fps\":%.1f,\"worstMs\":%.1f,\"stamina\":%.0f}", curFps, worstMs, pet.stamina);
        io->writeLine(buf);
    }

    void updateTrayTip(const wchar_t* text) {
        if (!tray.hWnd) return;
        wcscpy_s(tray.szTip, text);
        Shell_NotifyIcon(NIM_MODIFY, &tray);
    }

    void applyModeVisuals() {
        if (!pet.cat.hwnd) return;
        LONG_PTR ex = GetWindowLongPtr(pet.cat.hwnd, GWL_EXSTYLE);
        if (mode == Mode::Work) {
            held = pet.drag = false;
            laser.set(0);
            if (ex & WS_EX_TRANSPARENT) {
                SetWindowLongPtr(pet.cat.hwnd, GWL_EXSTYLE, ex & ~WS_EX_TRANSPARENT);
                SetWindowPos(pet.cat.hwnd, HWND_TOPMOST, 0, 0, 0, 0,
                    SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_FRAMECHANGED);
            }
            pet.ensureWorkPosition();
            pet.resetPlayPacer();
            updateTrayTip(L"桌面萌宠 · 营业模式");
            dirty = true;
        } else if (mode == Mode::Play) {
            if (catPressed || catDragging) {
                catPressed = false;
                catDragging = false;
                pet.workDragging = false;
                ReleaseCapture();
            }
            pet.toolYarnActive = false;
            pet.petPurrRemaining = 0.0;
            pet.suspendRoam(true);
            pet.resetPlayPacer();
            if (!(ex & WS_EX_TRANSPARENT)) {
                SetWindowLongPtr(pet.cat.hwnd, GWL_EXSTYLE, ex | WS_EX_TRANSPARENT);
                SetWindowPos(pet.cat.hwnd, HWND_TOPMOST, 0, 0, 0, 0,
                    SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_FRAMECHANGED);
            }
            pet.screen = nullptr;
            if (!benchmark) laser.set(alwaysKeep ? 0 : (pet.drag ? 2 : 1));
            updateTrayTip(L"桌面萌宠 · 玩耍模式");
            dirty = true;
        } else {
            if (catPressed || catDragging) {
                catPressed = false;
                catDragging = false;
                pet.workDragging = false;
                ReleaseCapture();
            }
            held = pet.drag = false;
            pet.toolYarnActive = false;
            pet.suspendRoam(false);
            pet.resetPlayPacer();
            laser.set(0);
            pet.cat.hide();
            pet.yarn.hide();
            if (timer) CancelWaitableTimer(timer);
            updateTrayTip(L"桌面萌宠 · 已暂停");
        }
    }

    void togglePause() {
        mode = (mode == Mode::Paused) ? (companionStdio ? Mode::Work : Mode::Play) : Mode::Paused;
        applyModeVisuals();
        settings(true);
        emitConfigChanged();
    }

    void triggerPetCat() {
        pet.suspendRoam(true);
        pet.resetPlayPacer();
        pet.petPurrRemaining = 2.6;
        if (pet.effectiveState == AgentState::WaitingApproval && !pet.alertAcked) {
            pet.alertAcked = true;
            emitAckAlert();
        }
        dirty = true;
    }

    void menu(bool compact = false) {
        HMENU m = CreatePopupMenu();
        auto add = [&](UINT id, const wchar_t* name, bool on = false) {
            AppendMenu(m, MF_STRING | (on ? MF_CHECKED : 0), id, name);
        };
        auto addQuickItems = [&]() {
            bool canFeed = (mode != Mode::Paused) && (pet.foodCount > 0);
            bool canCare = (mode != Mode::Paused) && (pet.careCount > 0);
            std::wstring feedLabel = (mode == Mode::Paused)
                ? L"快捷喂食（已暂停）"
                : (pet.foodCount > 0
                    ? (L"快捷喂食 (" + std::to_wstring(pet.foodCount) + L")")
                    : L"快捷喂食（无口粮）");
            std::wstring careLabel = (mode == Mode::Paused)
                ? L"快捷护理（已暂停）"
                : (pet.careCount > 0
                    ? (L"快捷护理 (" + std::to_wstring(pet.careCount) + L")")
                    : L"快捷护理（无日用品）");
            AppendMenu(m, MF_STRING | (canFeed ? 0 : (MF_GRAYED | MF_DISABLED)), 400, feedLabel.c_str());
            AppendMenu(m, MF_STRING | (canCare ? 0 : (MF_GRAYED | MF_DISABLED)), 401, careLabel.c_str());
        };
        if (compact) {
            addQuickItems();
            AppendMenu(m, MF_SEPARATOR, 0, nullptr);
            add(200, L"营业模式（联动 Agent）", mode == Mode::Work);
            add(201, L"玩耍模式（激光逗猫）", mode == Mode::Play);
            add(202, L"暂停", mode == Mode::Paused);
            AppendMenu(m, MF_SEPARATOR, 0, nullptr);
            add(4, L"退出猫猫光标");
        } else {
            add(200, L"营业模式（联动 Agent）", mode == Mode::Work);
            add(201, L"玩耍模式（激光逗猫）", mode == Mode::Play);
            add(202, L"暂停", mode == Mode::Paused);
            AppendMenu(m, MF_SEPARATOR, 0, nullptr);
            addQuickItems();
            AppendMenu(m, MF_SEPARATOR, 0, nullptr);
            for (int i = 0; i < kCoatCount; ++i) {
                add(static_cast<UINT>(10 + i), kPetCatalog[i].label, pet.coatIndex == i);
            }
            AppendMenu(m, MF_SEPARATOR, 0, nullptr);
            add(55, L"小", pet.size == 55);
            add(78, L"中", pet.size == 78);
            add(116, L"大", pet.size == 116);
            AppendMenu(m, MF_SEPARATOR, 0, nullptr);
            add(300, L"低占用模式", lowPower);
            if (!companionStdio) {
                add(301, L"始终保留系统指针", alwaysKeep);
            }
            AppendMenu(m, MF_SEPARATOR, 0, nullptr);
            add(4, L"退出猫猫光标");
        }

        POINT p{};
        GetCursorPos(&p);
        SetForegroundWindow(control);
        int id = TrackPopupMenu(m, TPM_RETURNCMD | TPM_RIGHTBUTTON, p.x, p.y, 0, control, nullptr);
        DestroyMenu(m);
        PostMessage(control, WM_NULL, 0, 0);

        bool changed = false;
        if (id == 4) {
            quit = true;
        } else if (id == 200) {
            mode = Mode::Work; changed = true;
        } else if (id == 201) {
            mode = Mode::Play; changed = true;
        } else if (id == 202) {
            mode = Mode::Paused; changed = true;
        } else if (id >= 10 && id < 10 + kCoatCount) {
            pet.setCoatIndex(id - 10); changed = true;
        } else if (id == 55 || id == 78 || id == 116) {
            pet.size = id; changed = true;
        } else if (id == 300) {
            lowPower = !lowPower; changed = true;
        } else if (id == 301) {
            alwaysKeep = !alwaysKeep; changed = true;
        } else if (id == 400) {
            if (mode != Mode::Paused && pet.foodCount > 0) emitQuickAction("quick_feed");
        } else if (id == 401) {
            if (mode != Mode::Paused && pet.careCount > 0) emitQuickAction("quick_care");
        }
        if (changed) {
            applyModeVisuals();
            settings(true);
            emitConfigChanged();
        }
        dirty = true;
    }

    void processStdioInbox() {
        std::deque<std::string> batch;
        {
            std::lock_guard<std::mutex> lock(io->inboxMu);
            batch.swap(io->inbox);
        }
        for (const auto& line : batch) {
            JsonMsg msg;
            JsonParser parser(line);
            if (!parser.parse(msg)) continue;
            if (msg.type == "config") {
                bool modeChanged = false;
                if (msg.hasMode) {
                    Mode nextMode = mode;
                    if (modeFromString(msg.mode, nextMode) && nextMode != mode) {
                        mode = nextMode;
                        modeChanged = true;
                    }
                }
                if (msg.hasCoat) {
                    int idx = coatIndexFromString(msg.coat);
                    if (idx >= 0) pet.setCoatIndex(idx);
                }
                if (msg.hasEquipment) pet.cat.accMask = msg.accMask;
                if (msg.hasCare) {
                    pet.careHungry = msg.careHungry;
                    pet.careDirty = msg.careDirty;
                    pet.careVibrant = msg.careVibrant;
                }
                if (msg.hasSupplies) {
                    pet.foodCount = std::max(0, msg.foodCount);
                    pet.careCount = std::max(0, msg.careCount);
                }
                if (msg.hasScale && msg.scale > 0.0) {
                    pet.size = std::clamp(static_cast<int>(std::lround(msg.scale * 100.0)), 30, 200);
                }
                if (msg.hasLowPower) lowPower = msg.lowPower;
                if (msg.hasKeepPointer) alwaysKeep = msg.keepPointer;
                if (msg.hasSoundBubble) soundBubble = msg.soundBubble;
                if (modeChanged || msg.hasKeepPointer) applyModeVisuals();
                dirty = true;
            } else if (msg.type == "action" && msg.name=="feed" && mode!=Mode::Paused
                       && (!msg.hasCoat || coatIndexFromString(msg.coat)==pet.coatIndex)
                       && (msg.itemId=="cannedFood" || msg.itemId=="freezeDried" || msg.itemId=="driedFish")) {
                pet.richSnack=(msg.itemId=="freezeDried" || msg.itemId=="cannedFood");
                double cap=msg.itemId=="cannedFood"?90.:(msg.itemId=="freezeDried"?75.:35.);
                pet.stamina=std::min(kStaminaMax,pet.stamina+std::clamp(msg.staminaGain,0.,cap));
                if (pet.richSnack) {
                    pet.playResting=pet.playWaking=false;
                    if (pet.roamState==RoamState::Exhausted) pet.suspendRoam(true);
                }
                pet.feast=3.2;
                dirty=true;
            } else if (msg.type == "action" && msg.name == "care" && mode != Mode::Paused
                       && (!msg.hasCoat || coatIndexFromString(msg.coat) == pet.coatIndex)
                       && (msg.itemId == "groomBrush" || msg.itemId == "bubbleBath")) {
                pet.careIsBath = (msg.itemId == "bubbleBath");
                pet.careDuration = pet.careIsBath ? 3.6 : 3.2;
                pet.careAnim = pet.careDuration;
                if (pet.careIsBath) {
                    pet.stamina = std::min(kStaminaMax, pet.stamina + std::clamp(msg.staminaGain, 0.0, 15.0));
                    pet.playResting = pet.playWaking = false;
                    if (pet.roamState == RoamState::Exhausted) pet.suspendRoam(true);
                }
                dirty = true;
            } else if (msg.type == "agent") {
                AgentState next = AgentState::Idle;
                if (msg.hasState && agentStateFromString(msg.state, next)) {
                    pet.applyAgentState(next, msg.hasSeq, msg.seqRaw);
                    dirty = true;
                }
            } else if (msg.type == "quit") {
                quit = true;
                break;
            }
        }
    }

    void input(HRAWINPUT h) {
        if (mode != Mode::Play || benchmark) return;
        RAWINPUT ri{};
        UINT len = sizeof(ri);
        if (GetRawInputData(h, RID_INPUT, &ri, &len, sizeof(RAWINPUTHEADER)) == UINT(-1)) return;
        auto& m = ri.data.mouse;
        auto f = m.usButtonFlags;
        if (!f && !m.lLastX && !m.lLastY) return;
        dirty = true;
        if (laser.overlayOnly) {
            POINT pt{};
            if (GetCursorPos(&pt)) laser.syncOverlayPosition(pt);
        }
        if (!f) return;
        double t = now();
        if (f & RI_MOUSE_LEFT_BUTTON_DOWN) {
            GetCursorPos(&down);
            held = true;
            pet.play(black_pawLeft, 0.42, t);
        }
        if (f & RI_MOUSE_LEFT_BUTTON_UP) {
            held = false;
            pet.drop(t);
            if (!alwaysKeep) laser.set(1);
        }
        if (f & RI_MOUSE_RIGHT_BUTTON_DOWN) pet.play(black_pawRight, 0.42, t);
        if (f & RI_MOUSE_MIDDLE_BUTTON_DOWN) pet.play(black_pawBoth, 0.52, t);
        if (f & (RI_MOUSE_WHEEL | RI_MOUSE_HWHEEL)) {
            if (pet.action.first != black_roll.first || t - pet.actionTime >= 0.64) {
                pet.play(black_roll, 0.64, t);
            }
        }
    }

    void handleCatMouse(UINT msg) {
        if (mode != Mode::Work || benchmark) return;
        if (msg == WM_LBUTTONDOWN) {
            GetCursorPos(&catDownScreen);
            catPressed = true;
            catDragging = false;
            SetCapture(pet.cat.hwnd);
            dirty = true;
        } else if (msg == WM_MOUSEMOVE) {
            if (!catPressed) return;
            POINT p{};
            GetCursorPos(&p);
            if (!catDragging && std::hypot(static_cast<double>(p.x - catDownScreen.x),
                                           static_cast<double>(p.y - catDownScreen.y)) >= 3.0) {
                catDragging = true;
                pet.beginWorkDrag(p);
                dirty = true;
            }
            if (catDragging) {
                pet.moveWorkDrag(p);
                dirty = true;
            }
        } else if (msg == WM_LBUTTONUP) {
            if (!catPressed) return;
            bool wasDragging = catDragging;
            catPressed = false;
            catDragging = false;
            ReleaseCapture();
            POINT p{};
            GetCursorPos(&p);
            if (wasDragging) {
                pet.endWorkDrag(p);
            } else {
                triggerPetCat();
            }
            dirty = true;
        } else if (msg == WM_CAPTURECHANGED) {
            if (catPressed || catDragging) {
                bool wasDragging = catDragging;
                catPressed = false;
                catDragging = false;
                if (wasDragging) {
                    POINT p{};
                    GetCursorPos(&p);
                    pet.endWorkDrag(p);
                }
                dirty = true;
            }
        } else if (msg == WM_RBUTTONUP) {
            menu(true);
        }
    }

    static LRESULT CALLBACK proc(HWND w, UINT msg, WPARAM wp, LPARAM lp) {
        auto self = reinterpret_cast<App*>(GetWindowLongPtr(w, GWLP_USERDATA));
        if (self) try {
            if (w == self->pet.cat.hwnd && self->mode == Mode::Work && !self->benchmark) {
                if (msg == WM_MOUSEACTIVATE) return MA_NOACTIVATE;
                if (msg == WM_SETCURSOR) {
                    SetCursor(LoadCursor(nullptr, self->catDragging ? IDC_SIZEALL : IDC_HAND));
                    return TRUE;
                }
                if (msg == WM_LBUTTONDOWN || msg == WM_MOUSEMOVE || msg == WM_LBUTTONUP ||
                    msg == WM_CAPTURECHANGED || msg == WM_RBUTTONUP) {
                    self->handleCatMouse(msg);
                    return 0;
                }
            }
            if (msg == WM_INPUT) self->input(reinterpret_cast<HRAWINPUT>(lp));
            if (msg == WM_DISPLAYCHANGE || (msg == WM_DPICHANGED && w == self->control)) {
                self->pet.screen = nullptr;
                self->dirty = true;
            }
            if (msg == kMsgTray) {
                if (lp == WM_RBUTTONUP) self->menu(false);
                if (lp == WM_LBUTTONDBLCLK) self->togglePause();
            }
            if (msg == kMsgStdioCmd) {
                self->processStdioInbox();
            }
            if (msg == kMsgStdioEof) {
                self->quit = true;
            }
            if (msg == self->taskbar && !self->benchmark) {
                Shell_NotifyIcon(NIM_ADD, &self->tray);
            }
            if (msg == WM_CLOSE || msg == WM_ENDSESSION) {
                self->quit = true;
                return 0;
            }
        } catch (...) {
            self->failed = self->quit = true;
        }
        return DefWindowProc(w, msg, wp, lp);
    }

    void init(HINSTANCE instance) {
        pet.atlas.init();
        WNDCLASS cls{};
        cls.lpfnWndProc = proc;
        cls.hInstance = instance;
        cls.lpszClassName = L"CatCursor.Native";
        cls.hCursor = LoadCursor(nullptr, IDC_ARROW);
        check(RegisterClass(&cls) != 0);

        auto window = [&](DWORD extra) {
            HWND w = CreateWindowEx(WS_EX_TOOLWINDOW | extra, cls.lpszClassName, L"CatCursor",
                WS_POPUP, 0, 0, 1, 1, nullptr, nullptr, instance, nullptr);
            check(w != nullptr);
            SetWindowLongPtr(w, GWLP_USERDATA, reinterpret_cast<LONG_PTR>(this));
            return w;
        };

        control = window(0);
        DWORD overlay = WS_EX_NOACTIVATE | WS_EX_TRANSPARENT | WS_EX_LAYERED | WS_EX_TOPMOST;
        pet.cat.hwnd = window(overlay);
        pet.yarn.hwnd = window(overlay);

        timer = CreateWaitableTimerEx(nullptr, nullptr, CREATE_WAITABLE_TIMER_HIGH_RESOLUTION, TIMER_ALL_ACCESS);
        if (!timer) timer = CreateWaitableTimer(nullptr, FALSE, nullptr);
        check(timer != nullptr);

        if (!companionStdio && !benchmark) {
            wchar_t folder[MAX_PATH]{};
            GetEnvironmentVariable(L"LOCALAPPDATA", folder, MAX_PATH);
            prefs = std::wstring(folder) + L"\\CatCursor";
            CreateDirectory(prefs.c_str(), nullptr);
            prefs += L"\\preferences.txt";
        }
        settings(false);

        if (benchmark) {
            mode = Mode::Play;
            applyModeVisuals();
            return;
        }

        // Prevent child --guard process from inheriting host stdio pipes.
        HANDLE inHandle = GetStdHandle(STD_INPUT_HANDLE);
        HANDLE outHandle = GetStdHandle(STD_OUTPUT_HANDLE);
        HANDLE errHandle = GetStdHandle(STD_ERROR_HANDLE);
        if (inHandle && inHandle != INVALID_HANDLE_VALUE) SetHandleInformation(inHandle, HANDLE_FLAG_INHERIT, 0);
        if (outHandle && outHandle != INVALID_HANDLE_VALUE) SetHandleInformation(outHandle, HANDLE_FLAG_INHERIT, 0);
        if (errHandle && errHandle != INVALID_HANDLE_VALUE) SetHandleInformation(errHandle, HANDLE_FLAG_INHERIT, 0);

        laser.init(instance, cls.lpszClassName);
        io->controlHwnd.store(control);
        io->outHandle = outHandle;
        io->bindLaser(&laser);

        RAWINPUTDEVICE mouse{1, 2, RIDEV_INPUTSINK, control};
        check(RegisterRawInputDevices(&mouse, 1, sizeof(mouse)) != FALSE);

        tray.cbSize = sizeof(tray);
        tray.hWnd = control;
        tray.uID = 1;
        tray.uFlags = NIF_MESSAGE | NIF_ICON | NIF_TIP;
        tray.uCallbackMessage = kMsgTray;
        tray.hIcon = LoadIcon(instance, MAKEINTRESOURCE(101));
        wcscpy_s(tray.szTip, L"猫猫光标");
        check(Shell_NotifyIcon(NIM_ADD, &tray) != FALSE);

        applyModeVisuals();

        if (companionStdio) {
            emitReady();
            stdinThread = std::thread(stdinReaderLoop, io, inHandle);
        }
    }

    ~App() {
        io->shuttingDown.store(true);
        io->unbindControlAndLaser();
        laser.hideOverlay();
        laser.emergencyRestore();
        if (tray.hWnd) Shell_NotifyIcon(NIM_DELETE, &tray);
        if (timer) CloseHandle(timer);
        laser.destroyOverlay();
        for (auto w : {pet.cat.hwnd, pet.yarn.hwnd, control}) {
            if (w) DestroyWindow(w);
        }
        io->cleanExitDone.store(true);
        if (stdinThread.joinable()) stdinThread.detach();
    }

    void run() {
        double last = -1.0, deadline = 0.0, armed = -1.0, report = now(), shortest = 1.0, worstMs = 0.0;
        int frames = 0, total = 0;
        HANDLE waits[]{timer, laser.guard};
        int count = (benchmark || !laser.guard) ? 1 : 2;
        double start = now();
        while (!quit && !io->quitFlag.load()) {
            MSG msg;
            for (int i = 0; i < 64 && PeekMessage(&msg, nullptr, 0, 0, PM_REMOVE); ++i) {
                TranslateMessage(&msg);
                DispatchMessage(&msg);
            }
            if (quit || io->quitFlag.load()) break;
            double t = now();
            if (mode != Mode::Paused) {
                if (dirty) {
                    deadline = std::min(deadline, last + kMinInterval);
                    dirty = false;
                }
                if (t >= deadline && t - last >= kMinInterval) {
                    double dt = last < 0.0 ? kMinInterval : std::clamp(t - last, 0.001, 0.1);
                    double period = kMinInterval;
                    if (mode == Mode::Play) {
                        POINT p = pet.last;
                        GetCursorPos(&p);
                        if (benchmark) {
                            double u = t - start;
                            if (u >= 10.0) {
                                std::ofstream out("benchmark.txt");
                                out << "seconds " << u << " frames " << total << " fps " << (total / u)
                                    << " minimum_interval_ms " << (shortest * 1000.0) << "\n";
                                check(shortest >= kMinInterval && total > 0);
                                break;
                            }
                            p = {LONG(700 + 350 * std::sin(u * 4.0)), LONG(600 + 210 * std::sin(u * 6.0))};
                            pet.drag = u >= 3.0 && u < 6.0;
                            if (u >= 6.0 && pet.released < 0.0) pet.released = t;
                            pet.setCoatIndex(static_cast<int>(u) % kCoatCount);
                            if (u >= 8.0 && pet.actionTime < 0.0) pet.play(black_roll, 0.64, t);
                        } else {
                            if (held && !(GetAsyncKeyState(VK_LBUTTON) & 0x8000)) {
                                held = false;
                                pet.drop(t);
                            }
                            if (held && std::hypot(static_cast<double>(p.x - down.x),
                                                   static_cast<double>(p.y - down.y)) >= 3.0) {
                                pet.drag = true;
                            }
                        }
                        period = pet.renderPlay(p, t, dt);
                        if (!benchmark) {
                            laser.set(alwaysKeep ? 0 : (pet.drag ? 2 : 1));
                            if (laser.overlayOnly) laser.syncOverlayPosition(p);
                        }
                    } else {
                        if ((catPressed || catDragging) && !(GetAsyncKeyState(VK_LBUTTON) & 0x8000)) {
                            bool wasDragging = catDragging;
                            catPressed = false;
                            catDragging = false;
                            ReleaseCapture();
                            POINT p{};
                            GetCursorPos(&p);
                            if (wasDragging) pet.endWorkDrag(p);
                        }
                        if (catDragging) {
                            POINT p{};
                            GetCursorPos(&p);
                            pet.moveWorkDrag(p);
                        }
                        period = pet.renderWork(dt, lowPower, soundBubble);
                    }

                    if (total > 0) {
                        double frameGap = t - last;
                        shortest = std::min(shortest, frameGap);
                        worstMs = std::max(worstMs, frameGap * 1000.0);
                    }
                    ++total;
                    ++frames;
                    last = t;
                    deadline = t + std::max(kMinInterval, period);

                    double reportWindow = companionStdio ? 3.0 : 2.0;
                    if (!benchmark && t - report >= reportWindow) {
                        fps = frames / (t - report);
                        if (companionStdio) emitStats(fps, worstMs);
                        wchar_t tip[64];
                        swprintf_s(tip, L"猫猫光标 · %.1f FPS", fps);
                        updateTrayTip(tip);
                        frames = 0;
                        worstMs = 0.0;
                        report = t;
                    }
                }
                // Never catch up with a burst after a missed deadline.
                if (armed != deadline) {
                    LARGE_INTEGER due;
                    due.QuadPart = -std::max(1LL, static_cast<long long>(std::ceil((deadline - now()) * 1e7)));
                    check(SetWaitableTimer(timer, &due, 0, nullptr, nullptr, FALSE) != FALSE);
                    armed = deadline;
                }
            } else {
                armed = -1.0;
            }
            if (quit || io->quitFlag.load()) break;
            DWORD result = MsgWaitForMultipleObjectsEx(count, waits, INFINITE, QS_ALLINPUT, MWMO_INPUTAVAILABLE);
            if (result == WAIT_OBJECT_0) armed = -1.0;
            check(result != WAIT_FAILED && (count == 1 || result != WAIT_OBJECT_0 + 1));
        }
        check(!failed);
    }
};

static int runYuanbaoSelfTest() {
    auto writeOut = [](const std::string& text) {
        HANDLE out = GetStdHandle(STD_OUTPUT_HANDLE);
        if (!out || out == INVALID_HANDLE_VALUE) {
            if (AttachConsole(ATTACH_PARENT_PROCESS)) {
                out = GetStdHandle(STD_OUTPUT_HANDLE);
            }
        }
        if (out && out != INVALID_HANDLE_VALUE) {
            DWORD written = 0;
            WriteFile(out, text.data(), static_cast<DWORD>(text.size()), &written, nullptr);
        }
    };

    auto makePet = [](int coatIdx) {
        Pet p;
        p.area = {0, 0, 1920, 1080};
        p.workArea = {0, 0, 1920, 1080};
        p.dpi = 1.0;
        p.size = 78;
        p.rng.seed(1337u);
        p.coatIndex = coatIdx;
        p.x = 960.0;
        p.y = 540.0;
        p.last = {960, 540};
        p.lastMove = 0.0;
        p.resetPlayPacer();
        p.playGuideX = p.x;
        p.playGuideY = p.y;
        p.playGuideAnchored = true;
        return p;
    };

    int failures = 0;
    std::string report;
    auto record = [&](const std::string& name, bool ok, const std::string& detail) {
        report += (ok ? "PASS " : "FAIL ") + name + (detail.empty() ? "" : ": " + detail) + "\n";
        if (!ok) ++failures;
    };

    // 1. 5 consecutive rounds of fatigue rest -> 1200px distant pointer -> wake -> chase (with dt=0.10s hitch)
    constexpr double kDirs[5][2] = {
        {1.0, 0.0},
        {0.8, 0.6},
        {0.0, 1.0},
        {-1.0, 0.0},
        {-0.8, -0.6},
    };
    Pet yb = makePet(kCoatYuanbao);
    const double s = yb.currentScale();
    const double dtBase = 0.025;
    double t = 0.0;
    for (int round = 0; round < 5; ++round) {
        int runFrames = 0;
        bool sawRest = false;
        bool sawWake = false;
        bool restExitHzOk = false;
        bool restMoved = false;
        bool wakeMoved = false;
        bool injectedHitch = false;
        double maxJump = 0.0;
        double worstRatio = 0.0;
        POINT anchorPt{static_cast<LONG>(std::lround(yb.x)), static_cast<LONG>(std::lround(yb.y))};
        POINT farPt{
            std::clamp(static_cast<LONG>(std::lround(yb.x + kDirs[round][0] * 1200.0)), 20L, 1900L),
            std::clamp(static_cast<LONG>(std::lround(yb.y + kDirs[round][1] * 1200.0)), 20L, 1060L)
        };
        int postWakeFrames = 0;
        for (int i = 0; i < 1200; ++i) {
            bool wasResting = yb.playResting;
            bool wasWaking = yb.playWaking;
            double dt = dtBase;
            if (sawWake && !yb.playWaking && !yb.playResting && !injectedHitch) {
                dt = 0.10;
                injectedHitch = true;
            }
            t += dt;
            double prevX = yb.x;
            double prevY = yb.y;
            POINT targetPt = sawRest ? farPt : POINT{
                std::clamp(anchorPt.x + (((i / 20) % 2 == 0) ? 260L : -260L), 40L, 1880L),
                anchorPt.y
            };
            Pet::PlayStepResult res = yb.stepPlayState(targetPt, t, dt, s);
            double jump = std::hypot(yb.x - prevX, yb.y - prevY);
            double budget = kYuanbaoBehavior.playMaxChaseSpeed * s * std::clamp(dt, 0.001, 0.05);
            if (jump > maxJump) maxJump = jump;
            if (budget > 0.0 && jump / budget > worstRatio) worstRatio = jump / budget;
            if (res.clip.first == black_run.first) ++runFrames;
            if (wasResting && yb.playResting && jump > 1e-6) restMoved = true;
            if (wasResting && yb.playWaking && res.hz == 60.0) restExitHzOk = true;
            if (wasWaking && yb.playWaking && jump > 1e-6) wakeMoved = true;
            if (yb.playResting) sawRest = true;
            if (yb.playWaking) sawWake = true;
            if (sawWake && !yb.playWaking && !yb.playResting) {
                ++postWakeFrames;
                if (postWakeFrames >= 120) break;
            }
        }
        bool ok = sawRest && sawWake && restExitHzOk && !restMoved && !wakeMoved &&
                  runFrames == 0 && worstRatio <= 1.0 + 1e-6 && injectedHitch;
        char buf[220];
        std::snprintf(buf, sizeof(buf),
            "round=%d runFrames=%d sawRest=%d sawWake=%d restExitHz60=%d restMoved=%d wakeMoved=%d maxJump=%.2fpx worstRatio=%.4f",
            round + 1, runFrames, sawRest ? 1 : 0, sawWake ? 1 : 0,
            restExitHzOk ? 1 : 0, restMoved ? 1 : 0, wakeMoved ? 1 : 0, maxJump, worstRatio);
        record("yuanbao.play.round" + std::to_string(round + 1), ok, buf);
    }

    // 2. S2 quiet power-save progression (fixed stationary pointer) + post-quiet-sleep hitch clamp
    {
        Pet quietPet = makePet(kCoatYuanbao);
        quietPet.angle = 0.0;
        double qs = quietPet.currentScale();
        double qt = 0.0;
        const POINT stay{1120, 540};
        const double restGap = 36.0 * qs;
        const double restTx = std::clamp(stay.x - restGap * std::sin(-kPi / 4.0), quietPet.area.left + 32.0 * qs, quietPet.area.right - 32.0 * qs);
        const double restTy = std::clamp(stay.y - restGap * 0.42 * std::cos(-kPi / 4.0), quietPet.area.top + 80.0 * qs, quietPet.area.bottom - 12.0 * qs);
        bool sawChaseWalk = false;
        bool midChaseSleep = false;
        bool sawSit12 = false, sawLie20 = false, sawSleep10 = false;
        bool sleepStable = true;
        double tSit = -1.0, tLie = -1.0, tSleep = -1.0;
        for (int i = 0; i < 200; ++i) {
            const double qDt = 0.05;
            qt += qDt;
            Pet::PlayStepResult res = quietPet.stepPlayState(stay, qt, qDt, qs);
            double distRest = std::hypot(restTx - quietPet.x, restTy - quietPet.y);
            if (res.clip.first == black_walk.first && distRest > 2.0) sawChaseWalk = true;
            if ((res.clip.first == black_sit.first || res.clip.first == black_lieDown.first || res.clip.first == black_sleep.first) && distRest > 2.0) {
                midChaseSleep = true;
            }
            if (!sawSit12 && res.clip.first == black_sit.first && res.hz == 12.0) {
                sawSit12 = true;
                tSit = qt;
            }
            if (!sawLie20 && res.clip.first == black_lieDown.first && res.hz == 20.0) {
                sawLie20 = true;
                tLie = qt;
            }
            if (!sawSleep10 && res.clip.first == black_sleep.first && res.hz == 10.0) {
                sawSleep10 = true;
                tSleep = qt;
            } else if (sawSleep10 && (res.clip.first != black_sleep.first || res.hz != 10.0)) {
                sleepStable = false;
            }
        }
        double preX = quietPet.x, preY = quietPet.y;
        POINT farAway{1850, 1000};
        qt += 0.10;
        Pet::PlayStepResult wakeMove = quietPet.stepPlayState(farAway, qt, 0.10, qs);
        double wakeJump = std::hypot(quietPet.x - preX, quietPet.y - preY);
        double maxAllowed = kYuanbaoBehavior.playMaxChaseSpeed * qs * 0.05;
        bool orderOk = sawSit12 && sawLie20 && sawSleep10 && (tLie > tSit) && (tSleep > tLie);
        bool ok = sawChaseWalk && !midChaseSleep && orderOk && sleepStable &&
                  wakeMove.clip.first == black_walk.first &&
                  wakeMove.clip.first != black_run.first &&
                  wakeJump <= maxAllowed + 1e-6;
        char buf[240];
        std::snprintf(buf, sizeof(buf),
            "walk=%d midChaseSleep=%d sit12=%d(%.2fs) lie20=%d(%.2fs) sleep10=%d(%.2fs) stable=%d wakeClipWalk=%d wakeJump=%.2fpx maxAllowed=%.2fpx",
            sawChaseWalk ? 1 : 0, midChaseSleep ? 1 : 0,
            sawSit12 ? 1 : 0, tSit, sawLie20 ? 1 : 0, tLie,
            sawSleep10 ? 1 : 0, tSleep, sleepStable ? 1 : 0,
            wakeMove.clip.first == black_walk.first ? 1 : 0, wakeJump, maxAllowed);
        record("yuanbao.s2.quietPowerSave", ok, buf);
    }

    // 3. Non-regression: cola (index 7) still enters black_run on a 1200px move
    {
        Pet cola = makePet(7);
        double cs = cola.currentScale();
        double ct = 0.0;
        bool colaRan = false;
        for (int i = 0; i < 10; ++i) {
            ct += 0.025;
            Pet::PlayStepResult res = cola.stepPlayState(POINT{1850, 540}, ct, 0.025, cs);
            if (res.clip.first == black_run.first) colaRan = true;
        }
        record("cola.nonRegression.run", colaRan, colaRan ? "entered black_run" : "never ran");
    }

    report += "SUMMARY failures=" + std::to_string(failures) + "\n";
    writeOut(report);
    return failures == 0 ? 0 : 1;
}

static bool hasArg(int argc, LPWSTR* argv, const wchar_t* flag) {
    for (int i = 1; i < argc; ++i) {
        if (!wcscmp(argv[i], flag)) return true;
    }
    return false;
}

int WINAPI wWinMain(HINSTANCE instance, HINSTANCE, LPWSTR, int) {
    int argc = 0;
    LPWSTR* argv = CommandLineToArgvW(GetCommandLineW(), &argc);
    if (!argv) return 1;

    if (argc >= 2 && wcscmp(argv[1], L"--guard") == 0) {
        int guardCode = guardMain(argc, argv);
        LocalFree(argv);
        return guardCode;
    }
    if (hasArg(argc, argv, L"--restore")) {
        LocalFree(argv);
        return restoreScheme() ? 0 : 1;
    }
    if (hasArg(argc, argv, L"--self-test-yuanbao")) {
        LocalFree(argv);
        return runYuanbaoSelfTest();
    }

    bool wantStdio = hasArg(argc, argv, L"--companion-stdio");
    bool wantBench = hasArg(argc, argv, L"--benchmark");
    LocalFree(argv);

    HANDLE single = CreateMutex(nullptr, FALSE, L"Local\\CatCursor.Windows");
    if (!single || GetLastError() == ERROR_ALREADY_EXISTS) {
        if (single) CloseHandle(single);
        return 2;
    }
    if (FAILED(CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED))) {
        CloseHandle(single);
        return 1;
    }

    int code = 0;
    try {
        App app;
        app.companionStdio = wantStdio;
        app.benchmark = wantBench;
        app.init(instance);
        app.run();
    } catch (...) {
        code = 1;
        if (!wantStdio && !wantBench) {
            MessageBox(nullptr, L"猫猫光标运行失败，已尝试恢复系统指针。", L"猫猫光标", MB_ICONERROR);
        }
    }
    CoUninitialize();
    CloseHandle(single);
    return code;
}
