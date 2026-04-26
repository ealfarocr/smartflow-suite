/**
 * Rate Limiting & Debounce Utilities for SmartFlow Suite
 * Prevents API flooding and optimizes performance
 */

// Debounce: Delays execution until user stops triggering for specified time
export const debounce = (func, wait = 300) => {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
};

// Throttle: Limits execution to once per specified interval
export const throttle = (func, limit = 1000) => {
    let inThrottle;
    return function executedFunction(...args) {
        if (!inThrottle) {
            func(...args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    };
};

// Async Debounce: For async functions, returns a promise
export const debounceAsync = (func, wait = 300) => {
    let timeout;
    let resolveList = [];

    return function executedFunction(...args) {
        return new Promise((resolve) => {
            resolveList.push(resolve);
            clearTimeout(timeout);
            timeout = setTimeout(async () => {
                const result = await func(...args);
                resolveList.forEach(r => r(result));
                resolveList = [];
            }, wait);
        });
    };
};

// Rate Limiter: Queues requests and processes them with delay
export class RateLimiter {
    constructor(maxRequestsPerMinute = 60, minDelayMs = 100) {
        this.queue = [];
        this.processing = false;
        this.requestCount = 0;
        this.maxRequests = maxRequestsPerMinute;
        this.minDelay = minDelayMs;
        this.windowStart = Date.now();
    }

    async enqueue(fn) {
        return new Promise((resolve, reject) => {
            this.queue.push({ fn, resolve, reject });
            this.processQueue();
        });
    }

    async processQueue() {
        if (this.processing || this.queue.length === 0) return;
        this.processing = true;

        while (this.queue.length > 0) {
            // Reset window if needed
            const now = Date.now();
            if (now - this.windowStart >= 60000) {
                this.requestCount = 0;
                this.windowStart = now;
            }

            // Check rate limit
            if (this.requestCount >= this.maxRequests) {
                const waitTime = 60000 - (now - this.windowStart);
                console.warn(`⚠️ Rate limit reached. Waiting ${waitTime}ms`);
                await new Promise(r => setTimeout(r, waitTime));
                this.requestCount = 0;
                this.windowStart = Date.now();
            }

            const { fn, resolve, reject } = this.queue.shift();

            try {
                const result = await fn();
                this.requestCount++;
                resolve(result);
            } catch (error) {
                reject(error);
            }

            // Minimum delay between requests
            await new Promise(r => setTimeout(r, this.minDelay));
        }

        this.processing = false;
    }
}

// Batch Queue: Collects items and processes them in batches
export class BatchQueue {
    constructor(processFn, batchSize = 50, flushInterval = 2000) {
        this.queue = [];
        this.processFn = processFn;
        this.batchSize = batchSize;
        this.flushInterval = flushInterval;
        this.timeout = null;
    }

    add(item) {
        this.queue.push(item);

        // Flush if batch size reached
        if (this.queue.length >= this.batchSize) {
            this.flush();
            return;
        }

        // Schedule flush after interval
        if (!this.timeout) {
            this.timeout = setTimeout(() => this.flush(), this.flushInterval);
        }
    }

    async flush() {
        if (this.queue.length === 0) return;

        clearTimeout(this.timeout);
        this.timeout = null;

        const batch = [...this.queue];
        this.queue = [];

        try {
            await this.processFn(batch);
            console.log(`✅ Batch processed: ${batch.length} items`);
        } catch (error) {
            console.error('❌ Batch processing failed:', error);
            // Re-queue failed items
            this.queue = [...batch, ...this.queue];
        }
    }
}

// Retry with Exponential Backoff
export const retryWithBackoff = async (fn, maxRetries = 3, baseDelay = 1000) => {
    let lastError;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
            return await fn();
        } catch (error) {
            lastError = error;

            if (attempt < maxRetries - 1) {
                const delay = baseDelay * Math.pow(2, attempt);
                console.warn(`⚠️ Attempt ${attempt + 1} failed. Retrying in ${delay}ms...`);
                await new Promise(r => setTimeout(r, delay));
            }
        }
    }

    throw lastError;
};

// Create singleton instances for global use
export const firebaseRateLimiter = new RateLimiter(50, 100); // 50 req/min, 100ms min delay
export const googleSheetsRateLimiter = new RateLimiter(30, 200); // 30 req/min, 200ms min delay

export default {
    debounce,
    throttle,
    debounceAsync,
    RateLimiter,
    BatchQueue,
    retryWithBackoff,
    firebaseRateLimiter,
    googleSheetsRateLimiter
};
