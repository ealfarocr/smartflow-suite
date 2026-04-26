/**
 * Meta Ads API Service
 * Official Graphic API Integration for Direct Metrics
 */

/**
 * Initializes the Facebook SDK with a dynamic App ID
 */
export const initFacebookSDK = (appId) => {
    if (!appId) {
        console.warn("Meta API: No App ID provided. Skipping SDK Initialization.");
        return Promise.reject(new Error("Missing App ID"));
    }

    return new Promise((resolve) => {
        window.fbAsyncInit = function () {
            window.FB.init({
                appId: appId,
                cookie: true,
                xfbml: true,
                version: 'v18.0'
            });
            resolve();
        };

        // Load Script
        (function (d, s, id) {
            var js, fjs = d.getElementsByTagName(s)[0];
            if (d.getElementById(id)) return;
            js = d.createElement(s); js.id = id;
            js.src = "https://connect.facebook.net/en_US/sdk.js";
            fjs.parentNode.insertBefore(js, fjs);
        }(document, 'script', 'facebook-jssdk'));
    });
};

/**
 * Trigger Facebook Login for Ads Scopes
 */
export const loginFacebookAds = () => {
    return new Promise((resolve, reject) => {
        if (!window.FB) {
            reject(new Error("Facebook SDK not initialized. Please provide a valid App ID first."));
            return;
        }
        window.FB.login((response) => {
            if (response.authResponse) {
                resolve(response.authResponse);
            } else {
                reject(new Error('User cancelled login or did not fully authorize.'));
            }
        }, { scope: 'ads_read,read_insights,business_management' });
    });
};

/**
 * Fetch Ad Accounts associated with the token
 */
export const getAdAccounts = async (accessToken) => {
    return new Promise((resolve, reject) => {
        window.FB.api(
            '/me/adaccounts',
            'GET',
            { fields: 'name,account_id,id,currency,amount_spent', access_token: accessToken },
            function (response) {
                if (!response || response.error) {
                    reject(response.error);
                } else {
                    resolve(response.data);
                }
            }
        );
    });
};

/**
 * Fetch Insights for a specific Ad Account
 */
export const getAccountInsights = async (adAccountId, accessToken, dateRange = 'this_month') => {
    // Map human ranges to Meta ranges
    const rangeMap = {
        'this_month': 'this_month',
        'last_30d': 'last_30d',
        'last_month': 'last_month',
        'lifetime': 'maximum'
    };

    return new Promise((resolve, reject) => {
        window.FB.api(
            `/${adAccountId}/insights`,
            'GET',
            {
                fields: 'spend,impressions,clicks,ctr,cpc,reach,conversions',
                date_preset: rangeMap[dateRange] || 'this_month',
                access_token: accessToken
            },
            function (response) {
                if (!response || response.error) {
                    reject(response.error);
                } else {
                    resolve(response.data);
                }
            }
        );
    });
};

/**
 * Fetch Active Campaigns
 */
export const getCampaigns = async (adAccountId, accessToken) => {
    return new Promise((resolve, reject) => {
        window.FB.api(
            `/${adAccountId}/campaigns`,
            'GET',
            {
                fields: 'name,status,objective,spend,insights{spend,reach,impressions,clicks,ctr,cpc}',
                access_token: accessToken
            },
            function (response) {
                if (!response || response.error) {
                    reject(response.error);
                } else {
                    resolve(response.data);
                }
            }
        );
    });
};
