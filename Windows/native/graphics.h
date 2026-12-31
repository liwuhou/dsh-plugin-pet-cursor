#pragma once
#include <wincodec.h>
#include <wrl/client.h>
#include <array>
#include <vector>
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

// ACC1: all coordinates are in the uncropped frame's bake-scale space.
struct Socket { int16_t x, y, angle; uint8_t scaleQ6, flags; };
struct Sprite { uint32_t offset, length; int16_t x, y; uint16_t w, h; };
static_assert(sizeof(Socket)==8 && sizeof(Sprite)==16);
struct Bitmap {
    unsigned accMask=0;
    uint64_t used=0;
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
    uint64_t clock=0;
    const BYTE* acc=nullptr;
    const Socket* sockets=nullptr;
    const Sprite* sprites=nullptr;
    std::array<std::vector<BYTE>,40> decoded;
    struct Overlay {
        const Sprite* sprite;
        const BYTE* src;
        int h;
        bool front;
        double x,y,c,s;
    };

    IWICBitmap* loadStrip(int stripId){
        check(stripId>=0 && stripId<kTotalStrips);
        if(cachedStripId==stripId && cachedStrip) return cachedStrip.Get();
        const Strip& s=strips[stripId];
        auto bmp=decode(bytes+s.offset, s.length);
        cachedStrip=bmp;
        cachedStripId=stripId;
        return cachedStrip.Get();
    }
    ComPtr<IWICBitmap> decode(const BYTE* data, DWORD size){
        ComPtr<IWICStream> stream;
        hr(factory->CreateStream(&stream));
        hr(stream->InitializeFromMemory(const_cast<BYTE*>(data), size));
        ComPtr<IWICBitmapDecoder> decoder;
        hr(factory->CreateDecoderFromStream(stream.Get(), nullptr, WICDecodeMetadataCacheOnDemand, &decoder));
        ComPtr<IWICBitmapFrameDecode> png;
        hr(decoder->GetFrame(0, &png));
        ComPtr<IWICFormatConverter> rgba;
        hr(factory->CreateFormatConverter(&rgba));
        hr(rgba->Initialize(png.Get(), GUID_WICPixelFormat32bppPBGRA, WICBitmapDitherTypeNone, nullptr, 0, WICBitmapPaletteTypeCustom));
        ComPtr<IWICBitmap> bmp;
        hr(factory->CreateBitmapFromSource(rgba.Get(), WICBitmapCacheOnLoad, &bmp));
        return bmp;
    }

    // Inverse affine sampling at pixel centres, transparent border, PBGRA
    // interpolation and source-over (the face and paws may be translucent).
    static void blend(BYTE* dst, const Bitmap& b, const Overlay& o){
        const auto& a=*o.sprite;
        const double inv=1/(o.c*o.c+o.s*o.s);
        for(int y=0;y<b.height;y++) for(int x=0;x<b.width;x++){
            const double dx=b.x+x+.5-o.x, dy=b.y+y+.5-o.y;
            const double u=(dx*o.c+dy*o.s)*inv-a.x-.5;
            const double v=(dy*o.c-dx*o.s)*inv-a.y-.5;
            if(u<=-1 || v<=-1 || u>=a.w || v>=o.h) continue;
            const int ix=int(std::floor(u)), iy=int(std::floor(v));
            double rgba[4]={};
            for(int j=iy;j<=iy+1;j++) for(int i=ix;i<=ix+1;i++){
                if(i<0 || j<0 || i>=a.w || j>=o.h) continue;
                double w=(1-std::abs(i-u))*(1-std::abs(j-v));
                for(int k=0;k<4;k++) rgba[k]+=o.src[4*(j*a.w+i)+k]*w;
            }
            auto d=dst+4*(y*b.width+x);
            for(int k=0;k<4;k++) d[k]=BYTE(std::min(255.,rgba[k]+d[k]*(1-rgba[3]/255.)+.5));
        }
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
        auto r=FindResource(nullptr, MAKEINTRESOURCE(103), RT_RCDATA);
        check(r!=nullptr);
        auto size=SizeofResource(nullptr,r);
        acc=static_cast<const BYTE*>(LockResource(LoadResource(nullptr,r)));
        check(acc && size>=16+24*kTotalFrames+40*16);
        const auto header=reinterpret_cast<const uint32_t*>(acc);
        check(!std::memcmp(acc,"ACC1",4) && header[1]==0x10001 && header[2]==kTotalFrames && header[3]==40);
        sockets=reinterpret_cast<const Socket*>(acc+16);
        sprites=reinterpret_cast<const Sprite*>(acc+16+24*kTotalFrames);
        for(int i=0;i<40;i++){
            const auto& a=sprites[i];
            check(a.w && a.h && a.w<=256 && a.h<=512 && a.offset<size && a.length<=size-a.offset);
        }
    }
    Bitmap& get(int id, double scale, unsigned accMask=0){
        check(id>=0 && id<kTotalFrames);
        auto* oldest=&cache[0];
        for(auto& b:cache){
            if(b.id==id && b.scale==scale && b.accMask==accMask){ b.used=++clock; return b; }
            if(b.used<oldest->used) oldest=&b;
        }
        auto& b=*oldest;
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
        const int px=b.x,py=b.y,pw=b.width,ph=b.height;
        int right=px+pw,bottom=py+ph,n=0;
        std::array<Overlay,6> layers{}; // Five mask bits plus the scarf rear layer.
        // A mask bit corresponds to each catalogue item in bake order.
        for(int item : {3,4,0,1,2}){
            if(!(accMask & (1u<<item))) continue;
            const Socket& q=sockets[3*id+(item<2?0:item==2?1:2)];
            if(!(q.flags&1) || !q.scaleQ6 || (item==3 && !(q.flags&2))) continue;
            int idx=item*8+((q.flags>>2)&7);
            const auto& a=sprites[idx];
            auto& data=decoded[idx];
            if(data.empty()){
                data.resize(4*a.w*a.h);
                auto bmp=decode(acc+a.offset,a.length);
                hr(bmp->CopyPixels(nullptr,4*a.w,UINT(data.size()),data.data()));
            }
            const double angle=q.angle*3.141592653589793/1800, z=scale*q.scaleQ6/64;
            const int h=item==4?a.h/2:a.h;
            Overlay o{&a,data.data(),h,bool(q.flags&2),scale*q.x,scale*q.y,z*std::cos(angle),z*std::sin(angle)};
            for(int u:{int(a.x),a.x+a.w}) for(int v:{int(a.y),a.y+h}){
                const double x=o.x+o.c*u-o.s*v, y=o.y+o.s*u+o.c*v;
                b.x=std::min(b.x,int(std::floor(x-z)));
                b.y=std::min(b.y,int(std::floor(y-z)));
                right=std::max(right,int(std::ceil(x+z)));
                bottom=std::max(bottom,int(std::ceil(y+z)));
            }
            if(item==4){
                o.front=false;
                layers[n++]=o;
                o.src+=4*a.w*h;
                o.front=true;
            }
            layers[n++]=o;
        }
        b.width=right-b.x;
        b.height=bottom-b.y;
        BITMAPINFO info{};
        info.bmiHeader={sizeof(BITMAPINFOHEADER), b.width, -b.height, 1, 32, BI_RGB};
        void* pixels=nullptr;
        if(b.image) DeleteObject(b.image);
        b.image=CreateDIBSection(nullptr, &info, DIB_RGB_COLORS, &pixels, nullptr, 0);
        check(b.image!=nullptr);
        const UINT stride=static_cast<UINT>(4*b.width);
        auto dst=static_cast<BYTE*>(pixels);
        if(!n){
            hr(scaled->CopyPixels(nullptr, stride, stride*static_cast<UINT>(b.height), dst));
        }else{
            std::memset(dst,0,stride*b.height);
            for(int i=0;i<n;i++) if(!layers[i].front) blend(dst,b,layers[i]);
            std::vector<BYTE> pet(4*pw*ph);
            hr(scaled->CopyPixels(nullptr,4*pw,UINT(pet.size()),pet.data()));
            for(int y=0;y<ph;y++) for(int x=0;x<pw;x++){
                auto src=pet.data()+4*(y*pw+x);
                auto out=dst+4*((py-b.y+y)*b.width+px-b.x+x);
                for(int k=0;k<4;k++) out[k]=BYTE(src[k]+(out[k]*(255-src[3])+127)/255);
            }
            for(int i=0;i<n;i++) if(layers[i].front) blend(dst,b,layers[i]);
        }
        b.accMask=accMask; b.used=++clock;
        b.id=id; b.scale=scale;
        return b;
    }
};
struct Layer {
    HWND hwnd=nullptr;
    HDC dc=CreateCompatibleDC(nullptr);
    int last=-1, opacity=0;
    unsigned accMask=0, shownMask=0;
    double zoom=0;
    POINT pos{};
    ~Layer(){DeleteDC(dc);}
    void hide(){if(last!=-1)ShowWindow(hwnd, SW_HIDE); last=-1;}
    void show(Atlas& atlas, int id, double scale, double x, double y, int alpha=255){
        auto& b=atlas.get(id, scale, accMask);
        POINT p{LONG(std::round(x))+b.x, LONG(std::round(y))+b.y};
        if(last==id && shownMask==accMask && zoom==scale && alpha==opacity){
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
        pos=p; last=id; shownMask=accMask; zoom=scale; opacity=alpha;
    }
};
