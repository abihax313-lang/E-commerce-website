let bag = [];
let bagTotal = 0;
let wishlist = [];
let userProfile = JSON.parse(localStorage.getItem('userProfile')) || { name: 'Guest User', email: 'Not logged in', phone: '' };
let orderHistory = JSON.parse(localStorage.getItem('orderHistory')) || [];
let latestOrderId = localStorage.getItem('latestOrderId') || null;

const ORDER_NOTIFICATION_EMAIL = 'aabhax313@mail.com';
const ALERT_NOTIFICATION_EMAIL = 'aabhax313@mail.com';
const WEB3FORMS_ACCESS_KEY = '4c4e1a26-502f-48f7-8cc8-0a92f87e0864';
const FLASH_WINDOW_MINUTES = 60;
const HERO_SLIDE_INTERVAL = 7000;
const MIN_COD_AMOUNT = 499;
const SMS_WEBHOOK_URL = localStorage.getItem('smsWebhookUrl') || ''; // e.g. https://hooks.zapier.com/...
const SMS_WEBHOOK_AUTH = localStorage.getItem('smsWebhookAuth') || ''; // optional bearer/api key
// Murf.ai Text-to-Speech Configuration
// To set your API key, either:
// 1. Click the voice toggle button in the chatbot and enter your API key when prompted
// 2. Call setMurfApiKey('your-api-key-here') from the browser console
// 3. Set it in localStorage: localStorage.setItem('murfApiKey', 'your-api-key-here')
let MURF_API_KEY = localStorage.getItem('murfApiKey') || 'ap2_95f0ca61-3cc1-4861-8403-c44fa76fe14d'; // Murf.ai API key
let MURF_VOICE_ENABLED = localStorage.getItem('murfVoiceEnabled') === 'true' || false; // Voice toggle state

const trackingStages = [
    { label: 'Order Placed', description: 'We received your order.' },
    { label: 'Processing', description: 'Team is preparing your package.' },
    { label: 'Shipped', description: 'Parcel has left our warehouse.' },
    { label: 'Out for Delivery', description: 'Courier is on the way.' },
    { label: 'Delivered', description: 'Package handed over successfully.' }
];

// Initialize profile on load
let heroSlides = [];
let heroDots = [];
let heroSliderTimer = null;
let currentHeroIndex = 0;
let codAllowed = true;
let checkoutTotalValue = 0;
let wishlistPreviewTimer = null;

document.addEventListener('DOMContentLoaded', function() {
    isLoggedIn = localStorage.getItem('isLoggedIn') === 'true' || false;
    loggedInUser = JSON.parse(localStorage.getItem('loggedInUser')) || null;
    otpData = JSON.parse(localStorage.getItem('otpData')) || null;
    loadProfile();
    updateBagCount();
    updateWishlistCount();
    initHeroSlider();
    
    // Initialize chatbot voice toggle button
    const voiceToggleBtn = document.getElementById('chatbot-voice-toggle');
    if (voiceToggleBtn) {
        voiceToggleBtn.classList.toggle('active', MURF_VOICE_ENABLED);
        voiceToggleBtn.setAttribute('aria-label', MURF_VOICE_ENABLED ? 'Disable voice' : 'Enable voice');
    }
    
    // Auto-set API key if not already in localStorage
    if (!localStorage.getItem('murfApiKey') && MURF_API_KEY !== 'YOUR_API_KEY') {
        localStorage.setItem('murfApiKey', MURF_API_KEY);
        console.log('Chatbot voice: API key automatically configured');
    }
    
    // Header scroll behavior
    const header = document.querySelector('header');
    let lastScroll = 0;
    
    window.addEventListener('scroll', function() {
        const currentScroll = window.pageYOffset || document.documentElement.scrollTop;
        
        if (currentScroll > 100) {
            header.classList.add('scrolled');
        } else {
            header.classList.remove('scrolled');
        }
        
        lastScroll = currentScroll;
    });

    const trackForm = document.getElementById('track-form');
    if (trackForm) {
        trackForm.addEventListener('submit', handleTrackOrderSubmit);
        const lastTracked = localStorage.getItem('lastTrackedOrderId');
        if (lastTracked) {
            const input = document.getElementById('track-order-id');
            if (input) input.value = lastTracked;
            processTracking(lastTracked, true);
        }
    }

    updateFlashOfferStatus();
    setInterval(updateFlashOfferStatus, 60000);
    updateCodAvailability(0);
});

// Smooth scroll to products section and show collection
function scrollToProducts() {
    const productsSection = document.getElementById('products');
    if (!productsSection) return;
    productsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// Add item to bag
function addToBag(productName, price) {
    bag.push({ name: productName, price: price });
    updateBagCount();
    showNotification(`${productName} added to bag!`);
    setTimeout(() => {
        openBag();
    }, 500);
}

// Update bag count in header
function updateBagCount() {
    const bagCount = document.querySelector('.bag-count');
    if (bagCount) bagCount.textContent = bag.length;
}

// Wishlist functions
function toggleWishlist(triggerOrName, price, image) {
    let button = null;
    let productName;
    let productPrice;
    let productImage;

    if (typeof triggerOrName === 'object' && triggerOrName !== null && triggerOrName.dataset) {
        button = triggerOrName;
        productName = button.dataset.productName;
        productPrice = Number(button.dataset.productPrice) || 0;
        productImage = button.dataset.productImage || '';
    } else {
        productName = triggerOrName;
        productPrice = price;
        productImage = image;
    }

    if (!productName) return;

    const existingIndex = wishlist.findIndex(item => item.name === productName);
    if (existingIndex > -1) {
        wishlist.splice(existingIndex, 1);
        showNotification(`${productName} removed from wishlist!`);
        if (button) button.classList.remove('active');
    } else {
        wishlist.push({ name: productName, price: productPrice, image: productImage });
        showNotification(`${productName} added to wishlist!`);
        if (button) button.classList.add('active');
    }
    updateWishlistCount();
    updateWishlistDisplay();
    syncWishlistButtons();
    showWishlistPreview();
}

function updateWishlistCount() {
    const wishlistCount = document.querySelector('.wishlist-count');
    if (wishlistCount) wishlistCount.textContent = wishlist.length;
}

function openWishlist() {
    const modal = document.getElementById('wishlist-modal');
    updateWishlistDisplay();
    modal.style.display = 'block';
}

function closeWishlist() {
    document.getElementById('wishlist-modal').style.display = 'none';
    hideWishlistPreview();
}

function updateWishlistDisplay() {
    const wishlistItems = document.getElementById('wishlist-items');
    if (wishlist.length === 0) {
        wishlistItems.innerHTML = '<p style="text-align: center; font-size: 1.3rem; color: #999; padding: 2rem;">Your wishlist is empty</p>';
        hideWishlistPreview();
    } else {
        wishlistItems.innerHTML = '';
        wishlist.forEach((item, index) => {
            const wishlistItem = document.createElement('div');
            wishlistItem.className = 'wishlist-item';
            wishlistItem.innerHTML = `
                <div style="display: flex; gap: 1rem; align-items: center; padding: 1rem; border-bottom: 1px solid #e0e0e0;">
                    <img src="${item.image}" alt="${item.name}" style="width: 80px; height: 80px; object-fit: cover; border-radius: 8px;" onerror="this.src='https://via.placeholder.com/80x80?text=Image'">
                    <div style="flex: 1;">
                        <h4 style="margin: 0 0 0.5rem 0; font-size: 1.2rem;">${item.name}</h4>
                        <p style="margin: 0; color: #667eea; font-weight: 600; font-size: 1.1rem;">₹${item.price.toLocaleString('en-IN')}</p>
                    </div>
                    <div style="display: flex; gap: 0.5rem; flex-direction: column;">
                        <button onclick="addToBag('${item.name}', ${item.price})" style="
                            font-family: 'Dancing Script', cursive;
                            font-size: 0.9rem;
                            padding: 0.5rem 1rem;
                            background: #667eea;
                            color: white;
                            border: none;
                            border-radius: 20px;
                            cursor: pointer;
                        ">Add to Bag</button>
                        <button onclick="removeFromWishlist(${index})" style="
                            font-family: 'Dancing Script', cursive;
                            font-size: 0.9rem;
                            padding: 0.5rem 1rem;
                            background: #ff6b6b;
                            color: white;
                            border: none;
                            border-radius: 20px;
                            cursor: pointer;
                        ">Remove</button>
                    </div>
                </div>
            `;
            wishlistItems.appendChild(wishlistItem);
        });
    }
}

function removeFromWishlist(index) {
    wishlist.splice(index, 1);
    updateWishlistCount();
    updateWishlistDisplay();
    syncWishlistButtons();
    showWishlistPreview();
}

function showWishlistPreview() {
    const preview = document.getElementById('wishlist-preview');
    if (!preview) return;
    if (wishlist.length === 0) {
        preview.innerHTML = '';
        hideWishlistPreview();
        return;
    }

    const latestItems = wishlist.slice(-3).reverse();
    const previewItems = latestItems.map(item => `
        <div class="wishlist-preview-item">
            <img src="${item.image}" alt="${item.name}" onerror="this.src='https://via.placeholder.com/64?text=%E2%80%94'">
            <div>
                <h4>${item.name}</h4>
                <p>₹${item.price.toLocaleString('en-IN')}</p>
            </div>
        </div>
    `).join('');

    const footerCta = `
        <button class="wishlist-preview-cta" onclick="openWishlist()">
            View Wishlist (${wishlist.length})
        </button>
    `;

    preview.innerHTML = previewItems + footerCta;
    preview.classList.add('visible');
    clearTimeout(wishlistPreviewTimer);
    wishlistPreviewTimer = setTimeout(() => hideWishlistPreview(), 3500);
}

function hideWishlistPreview() {
    const preview = document.getElementById('wishlist-preview');
    if (!preview) return;
    preview.classList.remove('visible');
    preview.innerHTML = '';
}

function syncWishlistButtons() {
    const buttons = document.querySelectorAll('.wishlist-btn');
    buttons.forEach(button => {
        const productName = button.dataset.productName;
        const isActive = wishlist.some(item => item.name === productName);
        button.classList.toggle('active', isActive);
    });
}

// Bag functions
function openBag() {
    const modal = document.getElementById('bag-modal');
    const bagItems = document.getElementById('bag-items');
    const bagTotalEl = document.getElementById('bag-total');
    
    if (bag.length === 0) {
        bagItems.innerHTML = '<p style="text-align: center; font-size: 1.3rem; color: #999; padding: 2rem;">Your bag is empty</p>';
        bagTotalEl.textContent = '0.00';
    } else {
        bagItems.innerHTML = '';
        let total = 0;
        
        bag.forEach((item, index) => {
            total += item.price;
            const bagItem = document.createElement('div');
            bagItem.className = 'bag-item';
            bagItem.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: center; width: 100%; flex-wrap: wrap; gap: 0.5rem;">
                    <span style="flex: 1; min-width: 150px;">${item.name}</span>
                    <div style="display: flex; align-items: center; gap: 1rem; flex-wrap: wrap;">
                        <span style="font-weight: 600; color: #667eea;">₹${item.price.toLocaleString('en-IN')}</span>
                        <button onclick="removeFromBag(${index})" style="
                            font-family: 'Dancing Script', cursive;
                            font-size: 1rem;
                            padding: 0.5rem 1rem;
                            background: #ff6b6b;
                            color: white;
                            border: none;
                            border-radius: 20px;
                            cursor: pointer;
                            white-space: nowrap;
                        ">Remove</button>
                    </div>
                </div>
            `;
            bagItems.appendChild(bagItem);
        });
        
        bagTotal = total;
        bagTotalEl.textContent = total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    
    modal.style.display = 'block';
}

function closeBag() {
    document.getElementById('bag-modal').style.display = 'none';
}

function removeFromBag(index) {
    bag.splice(index, 1);
    updateBagCount();
    openBag();
}

// Profile functions
let isLoggedIn = localStorage.getItem('isLoggedIn') === 'true' || false;
let loggedInUser = JSON.parse(localStorage.getItem('loggedInUser')) || null;
let otpData = JSON.parse(localStorage.getItem('otpData')) || null;
let otpSent = false;

function openProfile() {
    const modal = document.getElementById('profile-modal');
    loadProfile();
    updateLoginUI();
    resetOTPForm();
    modal.style.display = 'block';
}

function closeProfile() {
    document.getElementById('profile-modal').style.display = 'none';
    resetOTPForm();
}

function resetOTPForm() {
    const phoneSection = document.getElementById('phone-input-section');
    const otpSection = document.getElementById('otp-input-section');
    if (phoneSection) phoneSection.style.display = 'block';
    if (otpSection) otpSection.style.display = 'none';
    const phoneInput = document.getElementById('login-phone');
    const otpInput = document.getElementById('login-otp');
    if (phoneInput) phoneInput.value = '';
    if (otpInput) otpInput.value = '';
    otpSent = false;
}

function loadProfile() {
    if (isLoggedIn && loggedInUser) {
        document.getElementById('profile-name').textContent = loggedInUser.name || 'User';
        document.getElementById('profile-email').textContent = loggedInUser.phone || loggedInUser.email || 'Logged in';
        document.getElementById('profile-name-input').value = loggedInUser.name || '';
        document.getElementById('profile-email-input').value = loggedInUser.email || '';
        document.getElementById('profile-phone-input').value = loggedInUser.phone || '';
    } else {
        document.getElementById('profile-name').textContent = userProfile.name || 'Guest User';
        document.getElementById('profile-email').textContent = userProfile.email || 'Not logged in';
        document.getElementById('profile-name-input').value = userProfile.name || '';
        document.getElementById('profile-email-input').value = userProfile.email || '';
        document.getElementById('profile-phone-input').value = userProfile.phone || '';
    }
    const loginPhoneInput = document.getElementById('login-phone');
    if (loginPhoneInput) {
        const prefillPhone = (isLoggedIn && loggedInUser && loggedInUser.phone) || userProfile.phone || '';
        if (prefillPhone && !loginPhoneInput.value) {
            loginPhoneInput.value = prefillPhone;
        }
    }
    updateOrderHistory();
}

function updateLoginUI() {
    const loginSection = document.getElementById('login-section');
    const logoutSection = document.getElementById('logout-section');
    
    if (isLoggedIn) {
        if (loginSection) loginSection.style.display = 'none';
        if (logoutSection) logoutSection.style.display = 'block';
    } else {
        if (loginSection) loginSection.style.display = 'block';
        if (logoutSection) logoutSection.style.display = 'none';
    }
}

function sendOTP() {
    const phoneInput = document.getElementById('login-phone');
    const phone = phoneInput.value.trim();
    
    if (!phone || phone.length !== 10) {
        showNotification('Please enter a valid 10-digit phone number.');
        return;
    }
    
    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    
    // Store OTP data
    otpData = {
        phone: phone,
        otp: otp,
        timestamp: Date.now(),
        expiresIn: 5 * 60 * 1000 // 5 minutes
    };
    
    localStorage.setItem('otpData', JSON.stringify(otpData));
    
    // Attempt SMS delivery if provider is configured
    deliverOTPViaWebhook(phone, otp);
    
    // Show OTP in console for fallback testing
    console.log('OTP for ' + phone + ': ' + otp);
    
    // Show notification with masked OTP information
    showNotification(SMS_WEBHOOK_URL
        ? `OTP sent to +91-${phone}.`
        : `OTP sent to +91-${phone}. Test OTP: ${otp}`);
    
    // Show OTP input section
    const phoneSection = document.getElementById('phone-input-section');
    const otpSection = document.getElementById('otp-input-section');
    const phoneDisplay = document.getElementById('phone-display');
    
    if (phoneSection) phoneSection.style.display = 'none';
    if (otpSection) otpSection.style.display = 'block';
    if (phoneDisplay) phoneDisplay.textContent = phone;
    
    otpSent = true;
}

function verifyOTP() {
    const otpInput = document.getElementById('login-otp');
    const enteredOTP = otpInput.value.trim();
    
    if (!enteredOTP || enteredOTP.length !== 6) {
        showNotification('Please enter a valid 6-digit OTP.');
        return;
    }
    
    // Check if OTP data exists
    if (!otpData) {
        showNotification('Please request an OTP first.');
        resetOTPForm();
        return;
    }
    
    // Check if OTP is expired
    const now = Date.now();
    if (now - otpData.timestamp > otpData.expiresIn) {
        showNotification('OTP has expired. Please request a new one.');
        resetOTPForm();
        localStorage.removeItem('otpData');
        otpData = null;
        return;
    }
    
    // Verify OTP
    if (enteredOTP === otpData.otp) {
        // Login successful
        loggedInUser = {
            phone: otpData.phone,
            name: 'User',
            email: ''
        };
        
        isLoggedIn = true;
        localStorage.setItem('isLoggedIn', 'true');
        localStorage.setItem('loggedInUser', JSON.stringify(loggedInUser));
        localStorage.removeItem('otpData');
        otpData = null;
        
        showNotification('Login successful!');
        loadProfile();
        updateLoginUI();
        resetOTPForm();
    } else {
        showNotification('Invalid OTP. Please try again.');
        otpInput.value = '';
    }
}

function resendOTP() {
    if (otpData && otpData.phone) {
        const phoneInput = document.getElementById('login-phone');
        if (phoneInput) phoneInput.value = otpData.phone;
        sendOTP();
    } else {
        showNotification('Please enter your phone number first.');
        resetOTPForm();
    }
}

async function deliverOTPViaWebhook(phone, otp) {
    if (!SMS_WEBHOOK_URL) {
        console.warn('SMS_WEBHOOK_URL not configured. Using on-screen OTP only.');
        return false;
    }
    
    const payload = {
        phone: `+91${phone}`,
        otp,
        brand: 'Veil Elegance',
        expiresInMinutes: 5,
        template: `Your Veil Elegance login OTP is ${otp}. It expires in 5 minutes.`
    };
    
    try {
        const response = await fetch(SMS_WEBHOOK_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...(SMS_WEBHOOK_AUTH ? { Authorization: SMS_WEBHOOK_AUTH } : {})
            },
            body: JSON.stringify(payload)
        });
        
        if (!response.ok) {
            console.error('SMS webhook failed', response.status, await response.text());
            showNotification('We could not deliver the OTP via SMS. Please check your network or try again.');
            return false;
        }
        
        return true;
    } catch (error) {
        console.error('SMS webhook error', error);
        showNotification('OTP SMS delivery failed. Please try again or confirm the number.');
        return false;
    }
}

function handleLogout() {
    isLoggedIn = false;
    loggedInUser = null;
    localStorage.setItem('isLoggedIn', 'false');
    localStorage.removeItem('loggedInUser');
    localStorage.removeItem('otpData');
    otpData = null;
    
    showNotification('Logged out successfully!');
    loadProfile();
    updateLoginUI();
    resetOTPForm();
}

function saveProfile() {
    if (isLoggedIn && loggedInUser) {
        loggedInUser.name = document.getElementById('profile-name-input').value;
        loggedInUser.email = document.getElementById('profile-email-input').value;
        loggedInUser.phone = document.getElementById('profile-phone-input').value;
        localStorage.setItem('loggedInUser', JSON.stringify(loggedInUser));
    } else {
        userProfile.name = document.getElementById('profile-name-input').value;
        userProfile.email = document.getElementById('profile-email-input').value;
        userProfile.phone = document.getElementById('profile-phone-input').value;
        localStorage.setItem('userProfile', JSON.stringify(userProfile));
    }
    loadProfile();
    showNotification('Profile saved successfully!');
}

function updateOrderHistory() {
    const orderHistoryEl = document.getElementById('order-history');
    if (orderHistory.length === 0) {
        orderHistoryEl.innerHTML = '<p style="text-align: center; color: #999; padding: 1rem;">No orders yet</p>';
    } else {
        orderHistoryEl.innerHTML = '';
        orderHistory.forEach((order, index) => {
            const orderItem = document.createElement('div');
            orderItem.style.cssText = 'padding: 1rem; border-bottom: 1px solid #e0e0e0;';
            const orderLabel = order.orderId ? `Order ${order.orderId}` : `Order #${orderHistory.length - index}`;
            const itemCount = order.items ? order.items.length : 0;
            let orderHtml = `
                <h4 style="margin: 0 0 0.5rem 0;">${orderLabel}</h4>
                <p style="margin: 0.25rem 0; color: #666;">Items: ${itemCount}</p>
            `;
            if (order.discount && order.discount > 0) {
                orderHtml += `
                    <p style="margin: 0.25rem 0; color: #666;">Subtotal: ₹${(order.subtotal || order.total + order.discount).toLocaleString('en-IN')}</p>
                    <p style="margin: 0.25rem 0; color: #4CAF50;">Discount: -₹${order.discount.toLocaleString('en-IN')}</p>
                `;
            }
            orderHtml += `
                <p style="margin: 0.25rem 0; color: #666; font-weight: 600;">Total: ₹${order.total.toLocaleString('en-IN')}</p>
                <p style="margin: 0.25rem 0; color: #666;">Date: ${order.date}</p>
                <p style="margin: 0.25rem 0; color: #666;">Payment: ${order.paymentMethod}</p>
            `;
            if (order.estimatedDelivery) {
                orderHtml += `
                    <p style="margin: 0.25rem 0; color: #666;">Delivery ETA: ${order.estimatedDelivery}</p>
                `;
            }
            const stageIndex = getTrackingStage(order);
            const statusLabel = trackingStages[Math.min(stageIndex, trackingStages.length - 1)].label;
            orderHtml += `
                <p style="margin: 0.25rem 0; color: #666;">Status: ${statusLabel}</p>
            `;
            orderHtml += `
            `;
            orderItem.innerHTML = orderHtml;
            orderHistoryEl.appendChild(orderItem);
        });
    }
}

// Show notification
function showNotification(message) {
    const notification = document.createElement('div');
    const isMobile = window.innerWidth <= 768;
    const baseTransform = isMobile ? 'translateX(-50%)' : 'translateX(0)';
    
    notification.style.cssText = `
        position: fixed;
        top: ${isMobile ? '80px' : '100px'};
        ${isMobile ? 'left: 50%;' : 'right: 20px;'}
        background: linear-gradient(135deg, #667eea, #764ba2);
        color: white;
        padding: ${isMobile ? '0.8rem 1.5rem' : '1rem 2rem'};
        border-radius: 50px;
        font-family: 'Dancing Script', cursive;
        font-size: ${isMobile ? '1.1rem' : '1.3rem'};
        font-weight: 600;
        z-index: 3000;
        box-shadow: 0 4px 15px rgba(0, 0, 0, 0.3);
        max-width: ${isMobile ? '90%' : 'auto'};
        text-align: center;
        white-space: nowrap;
        transform: ${baseTransform} ${isMobile ? 'translateY(-20px)' : 'translateX(400px)'};
        opacity: 0;
        transition: transform 0.3s ease, opacity 0.3s ease;
    `;
    notification.textContent = message;
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.transform = baseTransform + ' translateY(0)';
        notification.style.opacity = '1';
    }, 10);
    
    setTimeout(() => {
        notification.style.transform = baseTransform + (isMobile ? ' translateY(-20px)' : ' translateX(400px)');
        notification.style.opacity = '0';
        setTimeout(() => notification.remove(), 300);
    }, 2000);
}

// Calculate estimated delivery time
function calculateDeliveryTime() {
    const today = new Date();
    const deliveryDate = new Date(today);
    deliveryDate.setDate(today.getDate() + 6);
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    
    const dayName = days[deliveryDate.getDay()];
    const day = deliveryDate.getDate();
    const month = months[deliveryDate.getMonth()];
    
    return `${dayName}, ${day} ${month}`;
}

function generateOrderId() {
    const timestamp = Date.now().toString().slice(-6);
    const random = Math.floor(100 + Math.random() * 900);
    return `HC${timestamp}${random}`;
}

function buildSmsMessage(orderId, customerName, totalAmount) {
    const name = customerName || 'Customer';
    const formattedTotal = totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const eta = calculateDeliveryTime();
    return `Hi ${name}, your Veil Elegance order ${orderId} worth ₹${formattedTotal} has been placed successfully. Estimated delivery by ${eta}. Thank you for shopping with us!`;
}

// Proceed to checkout
function proceedToCheckout() {
    if (bag.length === 0) {
        alert('Your bag is empty!');
        return;
    }
    
    closeBag();
    
    const checkoutModal = document.getElementById('checkout-modal');
    const checkoutItems = document.getElementById('checkout-items');
    const checkoutSubtotal = document.getElementById('checkout-subtotal');
    const checkoutDiscount = document.getElementById('checkout-discount');
    const checkoutTotal = document.getElementById('checkout-total');
    const deliveryTime = document.getElementById('delivery-time');
    const discountInfo = document.getElementById('discount-info');
    
    checkoutItems.innerHTML = '';
    let subtotal = 0;
    
    bag.forEach((item) => {
        subtotal += item.price;
        const checkoutItem = document.createElement('div');
        checkoutItem.className = 'checkout-item';
        checkoutItem.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; width: 100%; flex-wrap: wrap; gap: 0.5rem;">
                <span style="flex: 1; min-width: 150px;">${item.name}</span>
                <span style="font-weight: 600; color: #667eea;">₹${item.price.toLocaleString('en-IN')}</span>
            </div>
        `;
        checkoutItems.appendChild(checkoutItem);
    });
    
    // Calculate discount (₹100 off for first 2 orders)
    const discountAmount = orderHistory.length < 2 ? 100 : 0;
    const finalTotal = Math.max(0, subtotal - discountAmount);
    
    checkoutSubtotal.textContent = subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    checkoutDiscount.textContent = discountAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    checkoutTotal.textContent = finalTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    
    // Show discount info if applicable
    if (discountAmount > 0) {
        discountInfo.style.display = 'block';
        if (orderHistory.length === 0) {
            discountInfo.querySelector('p').textContent = '🎉 First Order Discount: -₹100';
        } else if (orderHistory.length === 1) {
            discountInfo.querySelector('p').textContent = '🎉 Second Order Discount: -₹100';
        }
    } else {
        discountInfo.style.display = 'none';
    }
    
    deliveryTime.textContent = calculateDeliveryTime();
    checkoutTotalValue = finalTotal;
    updateCodAvailability(finalTotal);

    checkoutModal.style.display = 'block';
}

// Close checkout modal
function closeCheckout() {
    document.getElementById('checkout-modal').style.display = 'none';
}

// Payment category switching
document.addEventListener('DOMContentLoaded', function() {
    const paymentCategories = document.querySelectorAll('.payment-category');
    paymentCategories.forEach(category => {
        category.addEventListener('click', function() {
            if (this.classList.contains('disabled')) {
                showNotification(`Cash on Delivery unlocks for orders of ₹${MIN_COD_AMOUNT} or more.`);
                return;
            }
            paymentCategories.forEach(cat => cat.classList.remove('active'));
            this.classList.add('active');
            const categoryType = this.getAttribute('data-category');
            updatePaymentOptions(categoryType);
        });
    });
});

function updatePaymentOptions(category, options = {}) {
    const { ignoreRestriction = false } = options;
    const paymentDetails = document.getElementById('payment-details');
    const categoryTitle = document.getElementById('payment-category-title');
    if (!paymentDetails || !categoryTitle) return;
    const paymentOptions = paymentDetails.querySelector('.payment-options');
    if (!paymentOptions) return;

    if (category === 'cod' && !codAllowed && !ignoreRestriction) {
        showNotification(`Cash on Delivery is available on orders of ₹${MIN_COD_AMOUNT} or more.`);
        const fallbackCategory = document.querySelector('.payment-category[data-category="upi"]');
        const paymentCategories = document.querySelectorAll('.payment-category');
        paymentCategories.forEach(cat => cat.classList.remove('active'));
        if (fallbackCategory) fallbackCategory.classList.add('active');
        return updatePaymentOptions('upi', { ignoreRestriction: true });
    }
    
    const paymentData = {
        'cod': {
            title: 'Cash On Delivery (Cash/UPI)',
            options: [
                { value: 'cod', label: 'Cash on Delivery (Cash/UPI)', icon: 'cod' }
            ]
        },
        'upi': {
            title: 'UPI (Pay via any App)',
            options: [
                { value: 'gpay', label: 'Google Pay', icon: 'gpay' },
                { value: 'phonepe', label: 'PhonePe', icon: 'phonepe' },
                { value: 'paytm', label: 'Paytm', icon: 'paytm' },
                { value: 'bhim', label: 'BHIM UPI', icon: 'bhim' }
            ]
        },
        'card': {
            title: 'Credit/Debit Card',
            options: [
                { value: 'visa', label: 'VISA', icon: 'visa' },
                { value: 'mastercard', label: 'MasterCard', icon: 'mastercard' },
                { value: 'amex', label: 'American Express', icon: 'amex' },
                { value: 'rupay', label: 'RuPay', icon: 'rupay' }
            ]
        },
        'paylater': {
            title: 'Pay Later',
            options: [
                { value: 'simpl', label: 'Simpl', icon: 'simpl' },
                { value: 'lazypay', label: 'LazyPay', icon: 'lazypay' }
            ]
        },
        'wallet': {
            title: 'Wallets',
            options: [
                { value: 'paytm', label: 'Paytm Wallet', icon: 'paytm' },
                { value: 'phonepe', label: 'PhonePe Wallet', icon: 'phonepe' },
                { value: 'amazon', label: 'Amazon Pay', icon: 'amazon' }
            ]
        },
        'emi': {
            title: 'EMI',
            options: [
                { value: 'emi', label: 'EMI Options', icon: 'emi' }
            ]
        },
        'netbanking': {
            title: 'Net Banking',
            options: [
                { value: 'sbi', label: 'State Bank of India', icon: 'sbi' },
                { value: 'hdfc', label: 'HDFC Bank', icon: 'hdfc' },
                { value: 'icici', label: 'ICICI Bank', icon: 'icici' }
            ]
        }
    };
    
    const data = paymentData[category] || paymentData['cod'];
    categoryTitle.textContent = data.title;
    
    paymentOptions.innerHTML = '';
    data.options.forEach((option, index) => {
        const label = document.createElement('label');
        label.className = 'payment-option';
        label.innerHTML = `
            <input type="radio" name="payment" value="${option.value}" ${index === 0 ? 'checked' : ''}>
            <div class="payment-option-content">
                <svg class="payment-icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z" fill="#4CAF50"/>
                </svg>
                <span>${option.label}</span>
            </div>
        `;
        paymentOptions.appendChild(label);
    });
}

// Gift card functions
function showGiftCardInput() {
    const giftCardInput = document.getElementById('gift-card-input');
    giftCardInput.style.display = giftCardInput.style.display === 'none' ? 'block' : 'none';
}

function applyGiftCard() {
    const code = document.getElementById('gift-card-code').value;
    if (code) {
        showNotification('Gift card applied successfully!');
        document.getElementById('gift-card-code').value = '';
    }
}

// Handle checkout form submission
function handleCheckout(event) {
    event.preventDefault();
    
    const formData = new FormData(event.target);
    const paymentMethod = formData.get('payment');
    const paymentNames = {
        'cod': 'Cash on Delivery',
        'gpay': 'Google Pay',
        'phonepe': 'PhonePe',
        'paytm': 'Paytm',
        'bhim': 'BHIM UPI',
        'visa': 'VISA',
        'mastercard': 'MasterCard',
        'amex': 'American Express',
        'rupay': 'RuPay',
        'simpl': 'Simpl',
        'lazypay': 'LazyPay',
        'emi': 'EMI',
        'sbi': 'SBI Net Banking',
        'hdfc': 'HDFC Net Banking',
        'icici': 'ICICI Net Banking'
    };
    
    const address = {
        name: document.getElementById('full-name').value,
        phone: document.getElementById('phone').value,
        address: document.getElementById('address').value,
        city: document.getElementById('city').value,
        state: document.getElementById('state').value,
        pincode: document.getElementById('pincode').value
    };
    
    // Calculate subtotal from bag items
    let subtotal = 0;
    bag.forEach(item => {
        subtotal += item.price;
    });
    
    // Calculate discount (₹100 off for first 2 orders)
    const discountAmount = orderHistory.length < 2 ? 100 : 0;
    const finalTotal = Math.max(0, subtotal - discountAmount);
    
    if (paymentMethod === 'cod' && finalTotal < MIN_COD_AMOUNT) {
        showNotification(`COD is available on orders of ₹${MIN_COD_AMOUNT} or more. Please choose a prepaid method.`);
        return;
    }
    
    const orderId = generateOrderId();
    const estimatedDelivery = calculateDeliveryTime();
    // Save order to history
    const order = {
        orderId,
        items: [...bag],
        subtotal: subtotal,
        discount: discountAmount,
        total: finalTotal,
        estimatedDelivery,
        paymentMethod: paymentNames[paymentMethod] || paymentMethod,
        address: address,
        date: new Date().toLocaleDateString('en-IN'),
        createdAt: Date.now(),
        status: 'Processing'
    };
    orderHistory.unshift(order);
    localStorage.setItem('orderHistory', JSON.stringify(orderHistory));
    
    const smsMessage = buildSmsMessage(orderId, address.name, finalTotal);
    showOrderSuccess(order, smsMessage);
    sendOrderNotification(order).catch(() => {
        console.warn('Order notification email failed');
    });
    
    // Reset bag
    bag = [];
    bagTotal = 0;
    updateBagCount();
    
    // Reset form
    event.target.reset();
    
    // Close modal
    closeCheckout();
    
    // Update profile order history
    updateOrderHistory();
}

function showOrderSuccess(order, smsMessage) {
    const modal = document.getElementById('order-success-modal');
    if (!modal) return;

    latestOrderId = order.orderId;
    localStorage.setItem('latestOrderId', latestOrderId);
    
    const orderIdEl = document.getElementById('order-id');
    const summaryEl = document.getElementById('order-summary');
    const smsEl = document.getElementById('order-sms-text');
    
    if (orderIdEl) orderIdEl.textContent = order.orderId || 'N/A';
    
    if (summaryEl) {
        const itemsList = (order.items || []).map(item => `
            <li>
                <span>${item.name}</span>
                <span>₹${item.price.toLocaleString('en-IN')}</span>
            </li>
        `).join('');
        
        const discountRow = order.discount && order.discount > 0 ? `
            <li>
                <span>Discount</span>
                <span>-₹${order.discount.toLocaleString('en-IN')}</span>
            </li>
        ` : '';
        
        summaryEl.innerHTML = `
            <ul>
                ${itemsList}
                <li>
                    <span>Subtotal</span>
                    <span>₹${order.subtotal.toLocaleString('en-IN')}</span>
                </li>
                ${discountRow}
                <li>
                    <span>Total Paid (${order.paymentMethod})</span>
                    <span>₹${order.total.toLocaleString('en-IN')}</span>
                </li>
                <li>
                    <span>Delivery ETA</span>
                    <span>${order.estimatedDelivery}</span>
                </li>
            </ul>
        `;
    }
    
    if (smsEl) {
        smsEl.textContent = smsMessage;
        smsEl.dataset.sms = smsMessage;
    }
    
    modal.style.display = 'block';
}

function closeOrderSuccess() {
    const modal = document.getElementById('order-success-modal');
    if (modal) modal.style.display = 'none';
}

function copySmsText() {
    const smsEl = document.getElementById('order-sms-text');
    if (!smsEl) return;
    const smsText = smsEl.textContent.trim();
    if (!smsText) return;
    
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(smsText)
            .then(() => showNotification('SMS text copied to clipboard!'))
            .catch(() => fallbackCopySms(smsText));
    } else {
        fallbackCopySms(smsText);
    }
}

function fallbackCopySms(text) {
    const tempInput = document.createElement('textarea');
    tempInput.value = text;
    document.body.appendChild(tempInput);
    tempInput.select();
    tempInput.setSelectionRange(0, 99999);
    document.execCommand('copy');
    document.body.removeChild(tempInput);
    showNotification('SMS text copied to clipboard!');
}

async function sendOrderNotification(order) {
    if (!WEB3FORMS_ACCESS_KEY) return;
    const formData = new FormData();
    formData.append('access_key', WEB3FORMS_ACCESS_KEY);
    formData.append('from_name', 'Veil Elegance Orders');
    formData.append('subject', `New order placed: ${order.orderId}`);
    formData.append('email', ORDER_NOTIFICATION_EMAIL);
    formData.append('message', buildOrderEmailMessage(order));

    try {
        const response = await fetch('https://api.web3forms.com/submit', {
            method: 'POST',
            body: formData
        });
        const data = await response.json();
        if (!data.success) {
            console.warn('Order email failed', data);
        }
    } catch (error) {
        console.error('Order email error', error);
    }
}

function buildOrderEmailMessage(order) {
    const items = (order.items || []).map(item => `• ${item.name} - ₹${item.price.toLocaleString('en-IN')}`).join('\n');
    return `
New order received!
Order ID: ${order.orderId}
Placed On: ${order.date}
Payment Method: ${order.paymentMethod}
Total: ₹${order.total.toLocaleString('en-IN')}
Delivery ETA: ${order.estimatedDelivery}
Customer: ${order.address.name || 'N/A'}
Phone: ${order.address.phone || 'N/A'}
City: ${order.address.city || 'N/A'}
Items:
${items}
    `.trim();
}

function handleTrackOrderSubmit(event) {
    event.preventDefault();
    const input = document.getElementById('track-order-id');
    if (!input) return;
    const orderId = input.value.trim();
    if (!orderId) return;
    processTracking(orderId);
}

function processTracking(orderId, silent = false) {
    const normalizedId = orderId.toUpperCase();
    const messageEl = document.getElementById('track-message');
    const resultEl = document.getElementById('track-result');
    const order = findOrderById(normalizedId);

    if (!order) {
        if (messageEl) {
            messageEl.style.color = '#ff3f6c';
            messageEl.textContent = 'Order not found. Please check the ID and try again.';
        }
        if (resultEl) resultEl.hidden = true;
        return;
    }

    if (messageEl && !silent) {
        messageEl.style.color = '#22c55e';
        messageEl.textContent = 'Great! Here is your latest tracking update.';
    }

    localStorage.setItem('lastTrackedOrderId', order.orderId);

    const trackedId = document.getElementById('tracked-id');
    const trackedDate = document.getElementById('tracked-date');
    const trackedPayment = document.getElementById('tracked-payment');
    const trackedItems = document.getElementById('tracked-items');
    const trackedTotal = document.getElementById('tracked-total');
    const trackedEta = document.getElementById('tracked-eta');

    if (trackedId) trackedId.textContent = order.orderId;
    if (trackedDate) trackedDate.textContent = order.date;
    if (trackedPayment) trackedPayment.textContent = order.paymentMethod;
    if (trackedItems) trackedItems.textContent = `${order.items.length} item(s)`;
    if (trackedTotal) trackedTotal.textContent = `₹${order.total.toLocaleString('en-IN')}`;
    if (trackedEta) trackedEta.textContent = order.estimatedDelivery || '—';

    updateTrackProgress(getTrackingStage(order));

    if (resultEl) resultEl.hidden = false;
}

function findOrderById(orderId) {
    return orderHistory.find(order => (order.orderId || '').toUpperCase() === orderId);
}

function getTrackingStage(order) {
    if (!order || !order.createdAt) return 0;
    const daysPassed = Math.floor((Date.now() - order.createdAt) / (1000 * 60 * 60 * 24));

    if (order.status === 'Delivered') {
        return trackingStages.length - 1;
    }

    if (daysPassed < 2) return 0; // Order placed
    if (daysPassed < 3) return 1; // Processing
    if (daysPassed < 4) return 2; // Shipped
    if (daysPassed < 6) return 3; // Out for delivery
    return trackingStages.length - 1; // Delivered
}

function updateTrackProgress(activeIndex) {
    const progressEl = document.getElementById('track-progress');
    if (!progressEl) return;
    const clampedIndex = Math.min(activeIndex, trackingStages.length - 1);

    const stepsHtml = trackingStages.map((stage, index) => {
        let stateClass = 'track-step';
        if (index < clampedIndex) {
            stateClass += ' completed';
        } else if (index === clampedIndex) {
            stateClass += ' active';
        }
        return `
            <div class="${stateClass}">
                <strong>${stage.label}</strong>
                <p style="margin:0;">${stage.description}</p>
            </div>
        `;
    }).join('');

    progressEl.innerHTML = stepsHtml;
}

function trackLatestOrder() {
    const orderId = latestOrderId || localStorage.getItem('latestOrderId');
    if (!orderId) {
        showNotification('No recent order found to track. Place an order first.');
        return;
    }
    closeOrderSuccess();
    scrollToTrackSection(orderId);
}

function scrollToTrackSection(orderId) {
    const trackSection = document.getElementById('track');
    const input = document.getElementById('track-order-id');
    if (trackSection) {
        trackSection.scrollIntoView({ behavior: 'smooth' });
    }
    if (input) {
        input.value = orderId;
    }
    setTimeout(() => processTracking(orderId), 400);
}

function updateFlashOfferStatus() {
    const statusEl = document.getElementById('flash-offer-status');
    const messageEl = document.getElementById('flash-offer-message');
    if (!statusEl || !messageEl) return;

    const now = new Date();
    const isFriday = now.getDay() === 5;
    const minutesSinceTen = (now.getHours() * 60 + now.getMinutes()) - (10 * 60);
    const flashLive = isFriday && minutesSinceTen >= 0 && minutesSinceTen < FLASH_WINDOW_MINUTES;

    if (flashLive) {
        messageEl.textContent = 'Flash deal LIVE! Grab 20% off premium veils with code FRIDAY10 before 11 AM.';
        statusEl.textContent = 'LIVE now';
        statusEl.classList.add('live');
    } else {
        statusEl.classList.remove('live');
        const nextFlash = getNextFlashDate(now);
        const formatted = nextFlash.toLocaleDateString('en-IN', { weekday: 'long', month: 'short', day: 'numeric' });
        messageEl.textContent = `Next flash deal drops ${formatted} at 10 AM IST. Set your alarm!`;
        statusEl.textContent = `Next flash: ${formatted}`;
    }
}

function initHeroSlider() {
    heroSlides = Array.from(document.querySelectorAll('.hero-slide'));
    if (heroSlides.length === 0) return;
    heroDots = Array.from(document.querySelectorAll('.hero-dot'));
    const slider = document.querySelector('.hero-slider');
    const prevBtn = document.querySelector('.hero-nav.prev');
    const nextBtn = document.querySelector('.hero-nav.next');

    const initialIndex = Math.max(heroSlides.findIndex(slide => slide.classList.contains('active')), 0);
    setHeroSlide(initialIndex);

    const handlePrev = () => {
        const newIndex = (currentHeroIndex - 1 + heroSlides.length) % heroSlides.length;
        setHeroSlide(newIndex);
        restartHeroTimer();
    };

    const handleNext = () => {
        const newIndex = (currentHeroIndex + 1) % heroSlides.length;
        setHeroSlide(newIndex);
        restartHeroTimer();
    };

    if (prevBtn) prevBtn.addEventListener('click', handlePrev);
    if (nextBtn) nextBtn.addEventListener('click', handleNext);

    heroDots.forEach((dot, index) => {
        dot.addEventListener('click', () => {
            setHeroSlide(index);
            restartHeroTimer();
        });
    });

    if (slider) {
        slider.addEventListener('mouseenter', pauseHeroTimer);
        slider.addEventListener('mouseleave', startHeroTimer);
        slider.addEventListener('touchstart', pauseHeroTimer, { passive: true });
        slider.addEventListener('touchend', startHeroTimer);
    }

    startHeroTimer();
}

function setHeroSlide(index) {
    if (!heroSlides.length) return;
    heroSlides.forEach((slide, slideIndex) => {
        const isActive = slideIndex === index;
        slide.classList.toggle('active', isActive);
        slide.setAttribute('aria-hidden', isActive ? 'false' : 'true');
    });

    if (heroDots.length) {
        heroDots.forEach((dot, dotIndex) => {
            const isActive = dotIndex === index;
            dot.classList.toggle('active', isActive);
            dot.setAttribute('aria-current', isActive ? 'true' : 'false');
        });
    }

    currentHeroIndex = index;
}

function startHeroTimer() {
    if (heroSlides.length < 2) return;
    pauseHeroTimer();
    heroSliderTimer = setInterval(() => {
        const nextIndex = (currentHeroIndex + 1) % heroSlides.length;
        setHeroSlide(nextIndex);
    }, HERO_SLIDE_INTERVAL);
}

function pauseHeroTimer() {
    if (heroSliderTimer) {
        clearInterval(heroSliderTimer);
        heroSliderTimer = null;
    }
}

function restartHeroTimer() {
    pauseHeroTimer();
    startHeroTimer();
}

function getNextFlashDate(current = new Date()) {
    const next = new Date(current);
    const day = current.getDay();
    let daysAhead = (5 - day + 7) % 7;
    if (daysAhead === 0 && current.getHours() >= 11) {
        daysAhead = 7;
    }
    next.setDate(current.getDate() + daysAhead);
    next.setHours(10, 0, 0, 0);
    return next;
}

// Handle contact form submission
function handleContact(event) {
    const form = event.target;
    const formData = new FormData(form);
    
    const submitBtn = form.querySelector('.submit-btn');
    const originalText = submitBtn.textContent;
    submitBtn.textContent = 'Sending...';
    submitBtn.disabled = true;
    
    fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        body: formData
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            showNotification('Thank you! Your message has been sent successfully.');
            form.reset();
        } else {
            showNotification('Sorry, there was an error. Please try again.');
        }
    })
    .catch(error => {
        console.error('Error:', error);
        showNotification('Sorry, there was an error. Please try again.');
    })
    .finally(() => {
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    });
    
    event.preventDefault();
}

function handleAlertSignup(event) {
    event.preventDefault();
    const form = event.target;
    const emailInput = form.querySelector('input[type="email"]');
    const button = form.querySelector('button');
    const email = emailInput ? emailInput.value.trim() : '';
    if (!email) {
        showNotification('Please add your email to get alerts.');
        return;
    }

    if (button) {
        button.disabled = true;
        button.dataset.originalText = button.textContent;
        button.textContent = 'Subscribing...';
    }

    const formData = new FormData();
    formData.append('access_key', WEB3FORMS_ACCESS_KEY);
    formData.append('from_name', 'Veil Elegance Alerts');
    formData.append('subject', 'New Arrival Alert Signup');
    formData.append('email', ALERT_NOTIFICATION_EMAIL);
    formData.append('cc_email', email);
    formData.append('message', `Please subscribe ${email} for Veil Elegance new-arrival alerts.`);

    fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        body: formData
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            showNotification('You are on the list! Watch your inbox every Friday.');
            form.reset();
        } else {
            showNotification('Unable to subscribe right now. Please try again.');
        }
    })
    .catch(() => {
        showNotification('Unable to subscribe right now. Please try again.');
    })
    .finally(() => {
        if (button) {
            button.disabled = false;
            button.textContent = button.dataset.originalText || 'Get Alerts';
        }
    });
}

// Close modal when clicking outside
window.onclick = function(event) {
    const bagModal = document.getElementById('bag-modal');
    const wishlistModal = document.getElementById('wishlist-modal');
    const profileModal = document.getElementById('profile-modal');
    const checkoutModal = document.getElementById('checkout-modal');
    const orderSuccessModal = document.getElementById('order-success-modal');
    
    if (event.target === bagModal) closeBag();
    if (event.target === wishlistModal) closeWishlist();
    if (event.target === profileModal) closeProfile();
    if (event.target === checkoutModal) closeCheckout();
    if (event.target === orderSuccessModal) closeOrderSuccess();
}

// Mobile menu toggle
const menuToggle = document.getElementById('menu-toggle');
const navLinks = document.getElementById('nav-links');
const navOverlay = document.getElementById('nav-overlay');
const shopToggle = document.querySelector('.shop-toggle');
const shopMenu = document.querySelector('.shop-menu');
const aboutNavToggle = document.querySelector('.nav-about-toggle');
const aboutNavMenu = document.querySelector('.nav-about-menu');

function toggleMobileMenu() {
    if (menuToggle && navLinks && navOverlay) {
        menuToggle.classList.toggle('active');
        navLinks.classList.toggle('active');
        navOverlay.classList.toggle('active');
    }
}

function closeShopMenu() {
    if (shopToggle && shopMenu) {
        shopToggle.setAttribute('aria-expanded', 'false');
        shopMenu.classList.remove('open');
    }
}

function toggleShopMenu(event) {
    event.preventDefault();
    event.stopPropagation();
    if (!shopToggle || !shopMenu) return;
    const isOpen = shopMenu.classList.contains('open');
    if (isOpen) {
        closeShopMenu();
    } else {
        shopToggle.setAttribute('aria-expanded', 'true');
        shopMenu.classList.add('open');
    }
}

function closeMobileMenu() {
    if (menuToggle && navLinks && navOverlay) {
        menuToggle.classList.remove('active');
        navLinks.classList.remove('active');
        navOverlay.classList.remove('active');
    }
    closeShopMenu();
    closeAboutMenu();
}

if (menuToggle) {
    menuToggle.addEventListener('click', toggleMobileMenu);
}

if (navOverlay) {
    navOverlay.addEventListener('click', closeMobileMenu);
}

if (shopToggle) {
    shopToggle.addEventListener('click', toggleShopMenu);
}

function closeAboutMenu() {
    if (aboutNavToggle && aboutNavMenu) {
        aboutNavToggle.setAttribute('aria-expanded', 'false');
        aboutNavMenu.classList.remove('open');
    }
}

function toggleAboutMenu(event) {
    event.preventDefault();
    event.stopPropagation();
    if (!aboutNavToggle || !aboutNavMenu) return;
    const isOpen = aboutNavMenu.classList.contains('open');
    if (isOpen) {
        closeAboutMenu();
    } else {
        aboutNavToggle.setAttribute('aria-expanded', 'true');
        aboutNavMenu.classList.add('open');
    }
}

if (aboutNavToggle) {
    aboutNavToggle.addEventListener('click', toggleAboutMenu);
}

if (shopMenu) {
    const shopLinks = shopMenu.querySelectorAll('a');
    shopLinks.forEach(link => {
        link.addEventListener('click', () => {
            closeShopMenu();
            closeMobileMenu();
        });
    });
}

if (aboutNavMenu) {
    const aboutLinks = aboutNavMenu.querySelectorAll('a');
    aboutLinks.forEach(link => {
        link.addEventListener('click', () => {
            closeAboutMenu();
            closeMobileMenu();
        });
    });
}

document.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    
    if (shopMenu && shopToggle) {
        const clickedToggle = target.closest('.shop-toggle');
        const clickedMenu = target.closest('.shop-menu');
        if (!clickedToggle && !clickedMenu) {
            closeShopMenu();
        }
    }
    
    if (aboutNavMenu && aboutNavToggle) {
        const clickedAboutToggle = target.closest('.nav-about-toggle');
        const clickedAboutMenu = target.closest('.nav-about-menu');
        if (!clickedAboutToggle && !clickedAboutMenu) {
            closeAboutMenu();
        }
    }
});

// Story reading function
function readStory(storyId) {
    const stories = {
        1: {
            title: "Elegance in Modesty",
            content: "Our premium satin hijabs represent the perfect fusion of luxury and modesty. Each piece is carefully crafted to provide both comfort and elegance. The smooth texture of satin glides effortlessly, making it ideal for daily wear while maintaining a sophisticated appearance. Whether you're attending a formal event or simply going about your day, our satin collection ensures you look and feel your best. The versatility of these hijabs allows for various styling options, from simple wraps to more elaborate designs. We believe that modesty should never compromise style, and our collection proves just that."
        },
        2: {
            title: "The Art of Layering",
            content: "Layering is an essential skill in modest fashion, and our neck covers and sleeves make it effortless. Our collection includes pieces designed to work seamlessly together, creating cohesive and stylish outfits. The key to successful layering is choosing pieces that complement each other in both color and texture. Our neck covers provide additional coverage while adding a touch of elegance to any outfit. The sleeves are perfect for extending coverage and can be easily paired with various tops and dresses. With our styling tips, you'll master the art of layering in no time, creating looks that are both modest and fashionable."
        },
        3: {
            title: "Sustainable Fashion Choices",
            content: "At Luxury Boutique, we're committed to sustainable fashion practices. Our premium cotton hijabs are made from high-quality, eco-friendly materials that are not only gentle on your skin but also on the environment. We believe in creating pieces that last, reducing the need for frequent replacements. By choosing quality over quantity, you're making a positive impact on both your wardrobe and the planet. Our sustainable approach extends beyond materials to our production processes, ensuring minimal waste and maximum care for our environment. Join us in making fashion choices that matter."
        }
    };
    
    const story = stories[storyId];
    if (story) {
        alert(`${story.title}\n\n${story.content}\n\nThank you for reading!`);
    }
}

// Chatbot functionality
let chatbotOpen = false;
let currentAudio = null; // Track current audio playback

function toggleChatbot(event, desiredState) {
    const chatbotContainer = document.getElementById('chatbot-container');
    const chatbotToggle = document.getElementById('chatbot-toggle');
    
    if (event) {
        event.stopPropagation();
        if (typeof event.preventDefault === 'function') {
            event.preventDefault();
        }
    }
    
    if (typeof desiredState === 'boolean') {
        chatbotOpen = desiredState;
    } else {
        chatbotOpen = !chatbotOpen;
    }
    
    if (chatbotOpen) {
        chatbotContainer.style.display = 'flex';
        chatbotToggle.style.display = 'none';
        document.getElementById('chatbot-input').focus();
    } else {
        chatbotContainer.style.display = 'none';
        chatbotToggle.style.display = 'flex';
    }
}

function handleChatbotKeyPress(event) {
    if (event.key === 'Enter') {
        sendChatbotMessage();
    }
}

function sendChatbotMessage() {
    const input = document.getElementById('chatbot-input');
    const message = input.value.trim();
    
    if (!message) return;
    
    // Add user message
    addChatbotMessage(message, 'user');
    input.value = '';
    
    // Simulate bot response
    setTimeout(() => {
        const botResponse = getChatbotResponse(message);
        addChatbotMessage(botResponse, 'bot');
    }, 500);
}

function addChatbotMessage(text, type) {
    const messagesContainer = document.getElementById('chatbot-messages');
    const messageDiv = document.createElement('div');
    messageDiv.className = `chatbot-message ${type}-message`;
    
    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';
    contentDiv.innerHTML = `<p>${text}</p>`;
    
    messageDiv.appendChild(contentDiv);
    messagesContainer.appendChild(messageDiv);
    
    // Scroll to bottom
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
    
    // Play audio for bot messages if voice is enabled
    if (type === 'bot') {
        console.log('Chatbot voice: Bot message received. Voice enabled:', MURF_VOICE_ENABLED, 'API key set:', MURF_API_KEY !== 'YOUR_API_KEY');
        if (MURF_VOICE_ENABLED && MURF_API_KEY !== 'YOUR_API_KEY') {
            playChatbotAudio(text);
        } else if (MURF_VOICE_ENABLED && MURF_API_KEY === 'YOUR_API_KEY') {
            console.warn('Chatbot voice: Voice is enabled but API key is not set. Please set your API key.');
        }
    }
}

// Murf.ai Text-to-Speech function with streaming support
async function playChatbotAudio(text) {
    try {
        // Stop any currently playing audio
        if (currentAudio) {
            currentAudio.pause();
            currentAudio = null;
        }
        
        // Clean text for TTS (remove emojis and special characters that might cause issues)
        const cleanText = text.replace(/[^\w\s.,!?;:()\-]/g, ' ').trim();
        
        if (!cleanText) {
            console.warn('Chatbot voice: No text to convert after cleaning');
            return;
        }
        
        console.log('Chatbot voice: Requesting audio for text:', cleanText.substring(0, 50) + '...');
        
        const url = 'https://global.api.murf.ai/v1/speech/stream';
        
        const requestData = {
            "voiceId": "en-US-matthew",
            "text": cleanText,
            "multiNativeLocale": "en-US",
            "model": "FALCON",
            "format": "MP3",
            "sampleRate": 24000,
            "channelType": "MONO"
        };
        
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'api-key': MURF_API_KEY
            },
            body: JSON.stringify(requestData)
        });
        
        if (!response.ok) {
            const errorText = await response.text();
            console.error('Chatbot voice API error:', response.status, response.statusText, errorText);
            throw new Error(`API error: ${response.status} ${response.statusText} - ${errorText}`);
        }
        
        // Handle streaming response - collect chunks as they arrive
        const reader = response.body.getReader();
        const chunks = [];
        let totalBytes = 0;
        
        // Process audio chunks as they arrive
        while (true) {
            const { done, value } = await reader.read();
            
            if (done) {
                // Stream ended
                console.log('Chatbot voice: Stream ended. Total bytes:', totalBytes);
                break;
            }
            
            // Process audio chunk
            chunks.push(value);
            totalBytes += value.length;
            
            // Log chunk info for debugging
            console.log('Chatbot voice: Received audio chunk:', value.length, 'bytes');
        }
        
        if (chunks.length === 0) {
            console.error('Chatbot voice: No audio chunks received');
            return;
        }
        
        // Combine all chunks into a single blob
        const audioBlob = new Blob(chunks, { type: 'audio/mpeg' });
        console.log('Chatbot voice: Created audio blob, size:', audioBlob.size, 'bytes');
        
        const audioUrl = URL.createObjectURL(audioBlob);
        
        // Create and play audio
        const audio = new Audio(audioUrl);
        currentAudio = audio;
        
        // Set volume
        audio.volume = 0.8;
        
        // Add error handlers before playing
        audio.addEventListener('error', (e) => {
            console.error('Chatbot voice: Audio playback error:', e);
            console.error('Audio error details:', {
                error: audio.error,
                code: audio.error?.code,
                message: audio.error?.message
            });
            URL.revokeObjectURL(audioUrl);
            currentAudio = null;
        });
        
        // Clean up after playback
        audio.addEventListener('ended', () => {
            console.log('Chatbot voice: Audio playback ended');
            URL.revokeObjectURL(audioUrl);
            currentAudio = null;
        });
        
        // Try to play audio
        try {
            await audio.play();
            console.log('Chatbot voice: Audio playback started successfully');
        } catch (playError) {
            console.error('Chatbot voice: Error playing audio:', playError);
            // Browser autoplay policy might block this - show user-friendly message
            if (playError.name === 'NotAllowedError') {
                console.warn('Chatbot voice: Autoplay blocked. User interaction required.');
                // Try to play on next user interaction
                const playOnInteraction = () => {
                    audio.play().catch(e => console.error('Chatbot voice: Still cannot play:', e));
                    document.removeEventListener('click', playOnInteraction);
                    document.removeEventListener('touchstart', playOnInteraction);
                };
                document.addEventListener('click', playOnInteraction, { once: true });
                document.addEventListener('touchstart', playOnInteraction, { once: true });
            } else {
                URL.revokeObjectURL(audioUrl);
                currentAudio = null;
            }
        }
        
    } catch (error) {
        console.error('Chatbot voice: Error generating speech:', error);
        // Show user-friendly error in console
        if (error.message.includes('API error')) {
            console.error('Chatbot voice: Please check your API key and try again.');
        }
    }
}

// Toggle voice on/off
function toggleChatbotVoice() {
    // Check if API key is set
    if (MURF_API_KEY === 'YOUR_API_KEY') {
        const apiKey = prompt('Please enter your Murf.ai API key to enable voice responses:');
        if (apiKey && apiKey.trim()) {
            MURF_API_KEY = apiKey.trim();
            localStorage.setItem('murfApiKey', MURF_API_KEY);
            console.log('Chatbot voice: API key set successfully');
        } else {
            alert('API key is required to enable voice responses. You can set it later by clicking the voice button again.');
            return;
        }
    }
    
    const newState = !MURF_VOICE_ENABLED;
    localStorage.setItem('murfVoiceEnabled', newState.toString());
    MURF_VOICE_ENABLED = newState;
    
    console.log('Chatbot voice: Toggled to', newState ? 'ENABLED' : 'DISABLED');
    
    const voiceToggleBtn = document.getElementById('chatbot-voice-toggle');
    if (voiceToggleBtn) {
        voiceToggleBtn.classList.toggle('active', newState);
        voiceToggleBtn.setAttribute('aria-label', newState ? 'Disable voice' : 'Enable voice');
    }
    
    // Stop audio if disabling
    if (!newState && currentAudio) {
        currentAudio.pause();
        currentAudio = null;
    }
    
    // Show status message
    if (newState) {
        console.log('Chatbot voice: Voice responses are now ENABLED');
    } else {
        console.log('Chatbot voice: Voice responses are now DISABLED');
    }
}

// Function to set/update API key (can be called from browser console)
function setMurfApiKey(apiKey) {
    if (apiKey && apiKey.trim()) {
        MURF_API_KEY = apiKey.trim();
        localStorage.setItem('murfApiKey', MURF_API_KEY);
        console.log('Chatbot voice: Murf.ai API key updated successfully!');
        return true;
    }
    console.error('Chatbot voice: Invalid API key');
    return false;
}

// Function to test voice functionality (can be called from browser console)
function testChatbotVoice() {
    console.log('=== Chatbot Voice Test ===');
    console.log('API Key set:', MURF_API_KEY !== 'YOUR_API_KEY' ? 'Yes' : 'No');
    console.log('API Key value:', MURF_API_KEY !== 'YOUR_API_KEY' ? MURF_API_KEY.substring(0, 10) + '...' : 'NOT SET');
    console.log('Voice enabled:', MURF_VOICE_ENABLED);
    console.log('Voice toggle button exists:', !!document.getElementById('chatbot-voice-toggle'));
    
    if (MURF_API_KEY !== 'YOUR_API_KEY' && MURF_VOICE_ENABLED) {
        console.log('Testing voice with sample text...');
        playChatbotAudio('Hello! This is a test of the voice functionality.');
    } else {
        console.warn('Voice is not properly configured. Please set API key and enable voice.');
    }
}

// Reload voice settings from localStorage (useful if settings changed elsewhere)
function reloadVoiceSettings() {
    MURF_API_KEY = localStorage.getItem('murfApiKey') || 'YOUR_API_KEY';
    MURF_VOICE_ENABLED = localStorage.getItem('murfVoiceEnabled') === 'true' || false;
    
    const voiceToggleBtn = document.getElementById('chatbot-voice-toggle');
    if (voiceToggleBtn) {
        voiceToggleBtn.classList.toggle('active', MURF_VOICE_ENABLED);
        voiceToggleBtn.setAttribute('aria-label', MURF_VOICE_ENABLED ? 'Disable voice' : 'Enable voice');
    }
    
    console.log('Chatbot voice: Settings reloaded. Voice enabled:', MURF_VOICE_ENABLED);
    return { apiKeySet: MURF_API_KEY !== 'YOUR_API_KEY', voiceEnabled: MURF_VOICE_ENABLED };
}

function getChatbotResponse(userMessage) {
    const message = userMessage.toLowerCase();
    
    // Product inquiries
    if (message.includes('product') || message.includes('hijab') || message.includes('price') || message.includes('cost')) {
        return "We have a beautiful collection of premium hijabs! Our products include Moja Lux Satin (₹7,499), Zera Neck Cover (₹6,699), Zera Modal Hijab (₹7,099), Classic Crochet Cotton Hijab (₹5,999), Metallic Hijab Pin (₹899), and Sleeves (₹1,299). Would you like to know more about any specific product?";
    }
    
    // Discount inquiries
    if (message.includes('discount') || message.includes('offer') || message.includes('deal') || message.includes('sale')) {
        return "Great news! We offer ₹100 off on your first 2 orders! This discount is automatically applied at checkout. Shop now to avail this special offer! 🎉";
    }
    
    // Shipping/Delivery
    if (message.includes('shipping') || message.includes('delivery') || message.includes('ship') || message.includes('when')) {
        return "We offer fast and secure delivery! Estimated delivery time is 5 days from order confirmation. Free shipping available on orders above ₹5,000. Your order will be carefully packaged and delivered to your doorstep.";
    }
    
    // Payment
    if (message.includes('payment') || message.includes('pay') || message.includes('cod') || message.includes('upi')) {
        return "We accept multiple payment methods: Cash on Delivery (COD), UPI (Google Pay, PhonePe, Paytm, BHIM), Credit/Debit Cards, Wallets, EMI, and Net Banking. Choose your preferred method at checkout!";
    }
    
    // Contact
    if (message.includes('contact') || message.includes('phone') || message.includes('email') || message.includes('whatsapp')) {
        return "You can reach us via:\n📧 Email: info@luxuryboutique.com\n📱 Phone: +91 95695 19323\n💬 WhatsApp: Click the green button to chat directly!\nWe're here to help! 😊";
    }
    
    // Size/Fit
    if (message.includes('size') || message.includes('fit') || message.includes('measurement')) {
        return "Our hijabs are designed to be versatile and fit most sizes comfortably. If you need specific measurements or have sizing questions, please contact us via WhatsApp or email, and we'll be happy to assist you!";
    }
    
    // Return/Exchange
    if (message.includes('return') || message.includes('exchange') || message.includes('refund')) {
        return "We have a hassle-free return and exchange policy! Items can be returned within 7 days of delivery in original condition. For more details, please contact our customer service team.";
    }
    
    // Greetings
    if (message.includes('hello') || message.includes('hi') || message.includes('hey')) {
        return "Hello! 👋 Welcome to Veil Elegance! I'm here to help you with any questions about our products, orders, or anything else. How can I assist you today?";
    }
    
    // Help
    if (message.includes('help') || message.includes('support')) {
        return "I'm here to help! I can assist you with:\n• Product information\n• Pricing and discounts\n• Shipping and delivery\n• Payment options\n• Returns and exchanges\n• General inquiries\n\nWhat would you like to know?";
    }
    
    // Default response
    return "Thank you for your message! For detailed assistance, please contact us via WhatsApp (click the green button) or email at info@luxuryboutique.com. Our team will respond promptly! 😊";
}

// Smooth scrolling for navigation links
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
            if (target.id === 'products') {
                target.style.display = 'block';
            }
            target.scrollIntoView({ behavior: 'smooth' });
            closeMobileMenu();
        }
    });
});

function updateCodAvailability(total) {
    codAllowed = total >= MIN_COD_AMOUNT;
    const codCategory = document.querySelector('.payment-category[data-category="cod"]');
    const guidanceEl = document.getElementById('payment-guidance');
    const codRadio = document.querySelector('#payment-details input[name="payment"][value="cod"]');
    const paymentCategories = document.querySelectorAll('.payment-category');

    if (codCategory) {
        codCategory.classList.toggle('disabled', !codAllowed);
        codCategory.setAttribute('aria-disabled', (!codAllowed).toString());
    }

    if (guidanceEl) {
        guidanceEl.textContent = codAllowed
            ? 'Great news! Your order qualifies for Cash on Delivery along with all prepaid methods.'
            : `Cash on Delivery unlocks at ₹${MIN_COD_AMOUNT}. Kindly pick a prepaid option for quicker processing.`;
    }

    if (codRadio) {
        codRadio.disabled = !codAllowed;
        if (!codAllowed && codRadio.checked) {
            const alternative = document.querySelector('#payment-details input[name="payment"]:not([value="cod"])');
            if (alternative) alternative.checked = true;
        }
    }

    if (!codAllowed) {
        paymentCategories.forEach(cat => {
            if (cat.dataset.category === 'cod') {
                cat.classList.remove('active');
            }
        });
        const fallbackCategory = document.querySelector('.payment-category[data-category="upi"]');
        if (fallbackCategory && !fallbackCategory.classList.contains('active')) {
            paymentCategories.forEach(cat => cat.classList.remove('active'));
            fallbackCategory.classList.add('active');
        }
        updatePaymentOptions('upi', { ignoreRestriction: true });
    } else {
        const activeCategory = document.querySelector('.payment-category.active');
        if (!activeCategory) {
            const codCat = document.querySelector('.payment-category[data-category="cod"]');
            if (codCat) {
                paymentCategories.forEach(cat => cat.classList.remove('active'));
                codCat.classList.add('active');
            }
            updatePaymentOptions('cod', { ignoreRestriction: true });
        }
    }
}

document.addEventListener('click', (event) => {
    const preview = document.getElementById('wishlist-preview');
    if (!preview || !preview.classList.contains('visible')) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const isWishlistTrigger = target.closest('.wishlist-btn') || target.closest('.wishlist-icon');
    if (!isWishlistTrigger && !preview.contains(target)) {
        hideWishlistPreview();
    }
});
