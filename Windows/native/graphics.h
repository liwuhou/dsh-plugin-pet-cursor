#pragma once
#include <wincodec.h>
#include <wrl/client.h>
#include <array>
#include <algorithm>
#include <cmath>
#include <stdexcept>
using Microsoft::WRL::ComPtr;
struct Clip {int first, dirs, count;};
#include "clips.h"
struct Strip {int offset, length;};
static_assert(sizeof(Strip) == 8);
struct Frame {int x, y, w, h, strip, stripY;};
static_assert(sizeof(Frame) == 24);
inline void check(bool ok) { if(!ok) throw std::runtime_error("Windows operation failed"); }
inline void hr(HRESULT result) { check(SUCCEEDED(result)); }

struct Bitmap {
    int id=-1, width=0, height=0, x=0, y=0;
    double scale=0;
    HBITMAP image=nullptr;
    ~Bitmap() {if(image) DeleteObject(image);}
};

// Frames are stored as vertical indexed PNG strips. Only one decoded strip and
// a bounded LRU cache of scaled, premultiplied frame DIBs stay resident.
class Atlas {
    ComPtr<IWICImagingFactory> factory;
    const BYTE* bytes=nullptr;
    const Strip* strips=nullptr;
    const Frame* frames=nullptr;
    int cachedStripId=-1;
    ComPtr<IWICBitmap> cachedStrip;
    std::array<Bitmap,48> cache; // Fits spinFall plus yarn and transitions.
    unsigned next=0;

    IWICBitmap* loadStrip(int stripId){
        check(stripId>=0 && stripId<kTotalStrips);
        if(cachedStripId==stripId && cachedStrip) return cachedStrip.Get();
        const Strip& s=strips[stripId];
        ComPtr<IWICStream> stream;
        hr(factory->CreateStream(&stream));
        hr(stream->InitializeFromMemory(const_cast<BYTE*>(bytes+s.offset), static_cast<DWORD>(s.length)));
        ComPtr<IWICBitmapDecoder> decoder;
        hr(factory->CreateDecoderFromStream(stream.Get(), nullptr, WICDecodeMetadataCacheOnDemand, &decoder));
        ComPtr<IWICBitmapFrameDecode> png;
        hr(decoder->GetFrame(0, &png));
        ComPtr<IWICFormatConverter> rgba;
        hr(factory->CreateFormatConverter(&rgba));
        hr(rgba->Initialize(png.Get(), GUID_WICPixelFormat32bppPBGRA, WICBitmapDitherTypeNone, nullptr, 0, WICBitmapPaletteTypeCustom));
        ComPtr<IWICBitmap> bmp;
        hr(factory->CreateBitmapFromSource(rgba.Get(), WICBitmapCacheOnLoad, &bmp));
        cachedStrip=bmp;
        cachedStripId=stripId;
        return cachedStrip.Get();
    }
public:
    void init(){
        hr(CoCreateInstance(CLSID_WICImagingFactory, nullptr, CLSCTX_INPROC_SERVER, IID_PPV_ARGS(&factory)));
        auto res=FindResource(nullptr, MAKEINTRESOURCE(102), RT_RCDATA);
        check(res!=nullptr);
        bytes=static_cast<const BYTE*>(LockResource(LoadResource(nullptr, res)));
        check(bytes!=nullptr);
        strips=reinterpret_cast<const Strip*>(bytes);
        frames=reinterpret_cast<const Frame*>(bytes + static_cast<size_t>(kTotalStrips) * sizeof(Strip));
    }
    Bitmap& get(int id, double scale){
        check(id>=0 && id<kTotalFrames);
        for(auto& b:cache) if(b.id==id && b.scale==scale) return b;
        auto& b=cache[next++%cache.size()];
        const Frame& f=frames[id];
        IWICBitmap* stripBmp=loadStrip(f.strip);
        WICRect rect{0, f.stripY, f.w, f.h};
        ComPtr<IWICBitmapClipper> clipper;
        hr(factory->CreateBitmapClipper(&clipper));
        hr(clipper->Initialize(stripBmp, &rect));
        b.width=std::max(1, static_cast<int>(std::round(f.w*scale)));
        b.height=std::max(1, static_cast<int>(std::round(f.h*scale)));
        b.x=static_cast<int>(std::round(f.x*scale));
        b.y=static_cast<int>(std::round(f.y*scale));
        ComPtr<IWICBitmapScaler> scaled;
        hr(factory->CreateBitmapScaler(&scaled));
        hr(scaled->Initialize(clipper.Get(), static_cast<UINT>(b.width), static_cast<UINT>(b.height), WICBitmapInterpolationModeLinear));
        BITMAPINFO info{};
        info.bmiHeader={sizeof(BITMAPINFOHEADER), b.width, -b.height, 1, 32, BI_RGB};
        void* pixels=nullptr;
        if(b.image) DeleteObject(b.image);
        b.image=CreateDIBSection(nullptr, &info, DIB_RGB_COLORS, &pixels, nullptr, 0);
        check(b.image!=nullptr);
        const UINT stride=static_cast<UINT>(4*b.width);
        hr(scaled->CopyPixels(nullptr, stride, stride*static_cast<UINT>(b.height), static_cast<BYTE*>(pixels)));
        b.id=id; b.scale=scale;
        return b;
    }
};
struct Layer {
    HWND hwnd=nullptr;
    HDC dc=CreateCompatibleDC(nullptr);
    int last=-1, opacity=0;
    double zoom=0;
    POINT pos{};
    ~Layer(){DeleteDC(dc);}
    void hide(){if(last!=-1)ShowWindow(hwnd, SW_HIDE); last=-1;}
    void show(Atlas& atlas, int id, double scale, double x, double y, int alpha=255){
        auto& b=atlas.get(id, scale);
        POINT p{LONG(std::round(x))+b.x, LONG(std::round(y))+b.y};
        if(last==id && zoom==scale && alpha==opacity){
            if(p.x!=pos.x||p.y!=pos.y)
                SetWindowPos(hwnd, nullptr, p.x, p.y, 0, 0, SWP_NOSIZE|SWP_NOZORDER|SWP_NOACTIVATE);
        }else{
            auto old=SelectObject(dc, b.image);
            SIZE sz{b.width, b.height}; POINT src{};
            BLENDFUNCTION blend{AC_SRC_OVER, 0, BYTE(alpha), AC_SRC_ALPHA};
            auto ok=UpdateLayeredWindow(hwnd, nullptr, &p, &sz, dc, &src, 0, &blend, ULW_ALPHA);
            SelectObject(dc, old);
            check(ok!=FALSE);
            if(last==-1) ShowWindow(hwnd, SW_SHOWNOACTIVATE);
        }
        pos=p; last=id; zoom=scale; opacity=alpha;
    }
};
