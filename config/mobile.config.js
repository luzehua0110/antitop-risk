/**
 * 移动端配置文件
 */
const mobileConfig = {
    // 视图配置
    view: {
        breakpoints: {
            xs: '320px',
            sm: '375px',
            md: '768px',
            lg: '1024px'
        },
        defaultScale: 'scale-to-fit',
        minScale: 0.5,
        maxScale: 2
    },

    // 触控配置
    touch: {
        swipeThreshold: 50,
        tapTimeout: 200,
        doubleTapDelay: 300,
        longPressDelay: 750
    },

    // 性能配置
    performance: {
        maxDataPoints: 90,      // 移动端最大数据点数
        updateInterval: 3000,   // 数据更新间隔(ms)
        maxIndicators: 5,       // 同时显示的最大指标数
        cacheExpiry: 300000     // 缓存过期时间(ms)
    },

    // 界面定制
    ui: {
        theme: 'auto',          // auto/light/dark
        fontSize: {
            base: 16,
            small: 14,
            large: 18
        },
        colors: {
            primary: '#1a73e8',
            secondary: '#5f6368',
            success: '#0f9d58',
            warning: '#f4b400',
            danger: '#db4437'
        }
    },

    // 手势控制
    gestures: {
        enabled: true,
        actions: {
            swipeLeft: 'nextChart',
            swipeRight: 'prevChart',
            swipeDown: 'refresh',
            pinch: 'zoom',
            doubleTap: 'reset'
        }
    },

    // 离线功能
    offline: {
        enabled: true,
        storage: {
            maxSize: 50 * 1024 * 1024,  // 50MB
            quotaWarningThreshold: 0.8
        },
        sync: {
            auto: true,
            interval: 300000    // 5分钟
        }
    }
};

export default mobileConfig;