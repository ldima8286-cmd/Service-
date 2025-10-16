const TELEGRAM_BOT_TOKEN = '8235627552:AAFLUAN5GYPU9HlDFuBEQuE-clitfVhb37Q';
const TELEGRAM_CHAT_IDS = ['1717331690', '5215555078', '2123279804'];
const API_URL = 'http://localhost:5000/api/new_order'

const SERVICE_TRANSLATIONS = {
    'maintenance': 'Техническое обслуживание',
    'engine': 'Ремонт двигателя',
    'electrical': 'Электрика',
    'diagnostics': 'Диагностика',
    'profilaktika': 'Профилактика тормозных дисков',
    'podveska': 'Подвеска',
    'other': 'Другая услуга'
};

document.addEventListener('DOMContentLoaded', function() {
    const customCursor = document.getElementById('customCursor');
    
    const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints;
    
    if (!isTouchDevice && customCursor) {
        document.addEventListener('mousemove', (e) => {
            customCursor.style.left = e.clientX + 'px';
            customCursor.style.top = e.clientY + 'px';
        });
        
        const hoverElements = document.querySelectorAll(
            'a, button, .btn, input, select, textarea, .service-card, .dot, .prev, .next, .feedback-btn'
        );

        hoverElements.forEach(el => {
            el.addEventListener('mouseenter', () => {
                customCursor.classList.add('hover');
            });
            el.addEventListener('mouseleave', () => {
                customCursor.classList.remove('hover');
            });
        });

        document.addEventListener('mousedown', () => {
            customCursor.classList.add('click');
        });
        
        document.addEventListener('mouseup', () => {
            customCursor.classList.remove('click');
        });

        document.addEventListener('mouseleave', () => {
            customCursor.style.opacity = '0';
        });
        
        document.addEventListener('mouseenter', () => {
            customCursor.style.opacity = '1';
        });

        customCursor.style.opacity = '0';
        
        document.addEventListener('mousemove', () => {
            customCursor.style.opacity = '1';
        }, { once: true });
    } else if (customCursor) {
        customCursor.style.display = 'none';
    }

    console.log('RR Auto Service - сайт загружен');
    
    initSmoothScroll();
    initModal();
    initSlideshow();
    initForms();
    initErrorHandling();
    initReviewsSystem(); 
    initMobileOptimization();
    initOrderSystem();
});


function initOrderSystem() {
    console.log('Initializing order system...');
    
    const appointmentForm = document.getElementById('appointment-form');
    if (appointmentForm) {
        appointmentForm.addEventListener('submit', async function(e) {
            await handleOrderFormSubmit(e, this, 'appointment');
        });
    }

    const feedbackForm = document.getElementById('feedbackForm');
    if (feedbackForm) {
        feedbackForm.addEventListener('submit', async function(e) {
            await handleOrderFormSubmit(e, this, 'feedback');
        });
    }
}

async function handleOrderFormSubmit(e, form, formType) {
    e.preventDefault();
    
    const formData = new FormData(form);
    const orderNumber = generateOrderNumber();
    const name = formData.get('name')?.trim();
    const phone = formData.get('phone')?.trim();
    
    if (!name || !phone) {
        showNotification('❌ Пожалуйста, заполните все обязательные поля', 'error');
        return;
    }
    let orderData = {
        order_number: orderNumber,
        customer_name: name,
        customer_phone: phone,
        timestamp: new Date().toLocaleString('ru-RU')
    };
    
    if (formType === 'appointment') {
        const serviceValue = formData.get('service')?.trim() || 'Не указано';
        const serviceTranslated = SERVICE_TRANSLATIONS[serviceValue] || serviceValue;
        
        orderData.car_model = formData.get('car')?.trim() || 'Не указано';
        orderData.service_type = serviceTranslated;
        orderData.description = `Запись через сайт: ${orderData.car_model} - ${serviceTranslated}`;
        orderData.car_number = formData.get('car_number')?.trim() || 'не указан';
    } else if (formType === 'feedback') {
        orderData.car_model = 'Не указано';
        orderData.service_type = 'Обратная связь';
        orderData.description = formData.get('message')?.trim() || 'Запрос обратной связи с сайта';
        orderData.car_number = 'не указан';
    }
    const submitBtn = form.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.textContent = 'Отправка...';
    submitBtn.disabled = true;
    
    try {
        console.log('📤 Отправка заказа:', orderData);
        
        const telegramResult = await sendOrderToTelegramBot(orderData);
        
        let formspreeSuccess = true;
        try {
            const formspreeResponse = await fetch(form.action, {
                method: 'POST',
                body: formData,
                headers: {
                    'Accept': 'application/json'
                }
            });
            formspreeSuccess = formspreeResponse.ok;
        } catch (formspreeError) {
            console.warn('Formspree ошибка:', formspreeError);
            formspreeSuccess = false;
        }
        
        if (telegramResult.success) {
            showNotification(`✅ Заявка #${orderNumber} отправлена! Данные сохранены в базе.`, 'success');
            form.reset();
            
            if (formType === 'feedback') {
                closeFeedbackModal();
            }
        } else {
            showNotification('⚠️ Заявка отправлена, но произошла ошибка сохранения в базе', 'warning');
            form.reset();
        }
        
    } catch (error) {
        console.error('Ошибка отправки:', error);
        showNotification('❌ Ошибка отправки заявки. Попробуйте позже.', 'error');
    } finally {
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}

async function sendOrderToTelegramBot(orderData) {
    try {
        console.log('🔄 Отправка в API бота...');
        
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(orderData)
        });
        
        const result = await response.json();
        console.log('📥 Ответ от API:', result);
        
        if (result.status === 'success') {
            return { success: true, data: result };
        } else {
            console.warn('API ошибка, пробуем резервный способ...');
            const telegramSuccess = await sendToTelegramAPI(formatOrderMessage(orderData));
            return { success: telegramSuccess, data: result };
        }
        
    } catch (error) {
        console.error('❌ Ошибка отправки в API бота:', error);
        
        console.log('🔄 Пробуем резервную отправку...');
        const telegramMessage = formatOrderMessage(orderData);
        const telegramSuccess = await sendToTelegramAPI(telegramMessage);
        
        return { success: telegramSuccess, data: null };
    }
}

async function sendToTelegramAPI(message) {
    try {
        let allSuccess = true;
        
        for (const chatId of TELEGRAM_CHAT_IDS) {
            const response = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    chat_id: chatId,
                    text: message,
                    parse_mode: 'HTML'
                })
            });
            
            const result = await response.json();
            console.log(`📨 Отправка для ${chatId}:`, result.ok);
            
            if (!result.ok) {
                allSuccess = false;
            }
        }
        
        return allSuccess;
        
    } catch (error) {
        console.error('❌ Ошибка резервной отправки:', error);
        return false;
    }
}

function formatOrderMessage(orderData) {
    return `
🚗 <b>НОВЫЙ ЗАКАЗ С САЙТА RR AUTO SERVICE</b>

📋 <b>Номер заказа:</b> ${orderData.order_number}
👤 <b>Клиент:</b> ${orderData.customer_name}
📞 <b>Телефон:</b> ${orderData.customer_phone}
🚘 <b>Автомобиль:</b> ${orderData.car_model}
🔧 <b>Услуга:</b> ${orderData.service_type}
📝 <b>Описание:</b> ${orderData.description}
⏰ <b>Время заявки:</b> ${orderData.timestamp}

🌐 <i>Заявка с сайта RR Auto Service</i>`;
}

function generateOrderNumber() {
    const now = new Date();
    return 'ORD' + now.getFullYear() + 
           String(now.getMonth() + 1).padStart(2, '0') +
           String(now.getDate()).padStart(2, '0') +
           String(now.getHours()).padStart(2, '0') +
           String(now.getMinutes()).padStart(2, '0') +
           String(now.getSeconds()).padStart(2, '0');
}

function closeFeedbackModal() {
    const feedbackModal = document.getElementById('feedbackModal');
    if (feedbackModal) {
        feedbackModal.classList.remove('active');
        document.body.style.overflow = 'auto';
    }
}


function initSmoothScroll() {
    document.querySelectorAll('nav a').forEach(anchor => {
        anchor.addEventListener('click', function(e) {
            e.preventDefault();
            const targetId = this.getAttribute('href');
            if (targetId.startsWith('#')) {
                const targetElement = document.querySelector(targetId);
                if (targetElement) {
                    const offsetTop = targetElement.offsetTop - 80;
                    window.scrollTo({
                        top: offsetTop,
                        behavior: 'smooth'
                    });
                }
            }
        });
    });

    document.getElementById('appointmentBtn')?.addEventListener('click', function(e) {
        e.preventDefault();
        const contactSection = document.querySelector('#contact');
        if (contactSection) {
            contactSection.scrollIntoView({
                behavior: 'smooth'
            });
        }
    });
}

function initModal() {
    const feedbackBtn = document.getElementById('feedbackBtn');
    const feedbackModal = document.getElementById('feedbackModal');
    const closeModal = document.getElementById('closeModal');

    if (feedbackBtn && feedbackModal) {
        feedbackBtn.addEventListener('click', () => {
            feedbackModal.classList.add('active');
            document.body.style.overflow = 'hidden';
        });

        closeModal.addEventListener('click', () => {
            feedbackModal.classList.remove('active');
            document.body.style.overflow = 'auto';
        });

        feedbackModal.addEventListener('click', (e) => {
            if (e.target === feedbackModal) {
                feedbackModal.classList.remove('active');
                document.body.style.overflow = 'auto';
            }
        });
    }

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            const activeModal = document.querySelector('.modal-overlay.active');
            if (activeModal) {
                activeModal.classList.remove('active');
                document.body.style.overflow = 'auto';
            }
        }
    });
}

function initForms() {
    const phoneInput = document.getElementById('feedbackPhone');
    if (phoneInput) {
        phoneInput.addEventListener('input', function(e) {
            let value = e.target.value.replace(/\D/g, '');
            if (value.startsWith('375')) {
                value = '+375' + value.substring(3);
            } else if (value.startsWith('80')) {
                value = '+375' + value.substring(2);
            } else if (!value.startsWith('+')) {
                value = '+375' + value;
            }
            
            let formattedValue = value.substring(0, 4);
            if (value.length > 4) formattedValue += ' (' + value.substring(4, 6);
            if (value.length > 6) formattedValue += ') ' + value.substring(6, 9);
            if (value.length > 9) formattedValue += '-' + value.substring(9, 11);
            if (value.length > 11) formattedValue += '-' + value.substring(11, 13);
            
            e.target.value = formattedValue.substring(0, 20);
        });
    }
}

let currentSlide = 0;
let slideInterval;

function initSlideshow() {
    const slides = document.querySelectorAll('.mySlides');
    const dots = document.querySelectorAll('.dot');
    const prevBtn = document.querySelector('.prev');
    const nextBtn = document.querySelector('.next');
    const slideshowContainer = document.querySelector('.slideshow-container');

    function showSlide(n) {
        if (slides.length === 0) return;
        
        slides.forEach(slide => slide.classList.remove('active'));
        dots.forEach(dot => dot.classList.remove('active'));
        
        currentSlide = (n + slides.length) % slides.length;
        
        slides[currentSlide].classList.add('active');
        if (dots[currentSlide]) {
            dots[currentSlide].classList.add('active');
        }
    }

    if (prevBtn) {
        prevBtn.addEventListener('click', () => showSlide(currentSlide - 1));
    }

    if (nextBtn) {
        nextBtn.addEventListener('click', () => showSlide(currentSlide + 1));
    }

    dots.forEach((dot, index) => {
        dot.addEventListener('click', () => showSlide(index));
    });

    function startSlideShow() {
        if (slides.length > 0) {
            slideInterval = setInterval(() => {
                showSlide(currentSlide + 1);
            }, 5000);
        }
    }

    function pauseSlideShow() {
        clearInterval(slideInterval);
    }

    if (slideshowContainer) {
        slideshowContainer.addEventListener('mouseenter', pauseSlideShow);
        slideshowContainer.addEventListener('mouseleave', startSlideShow);
        startSlideShow();
    }

    document.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') showSlide(currentSlide - 1);
        if (e.key === 'ArrowRight') showSlide(currentSlide + 1);
    });
}

function initReviewsSystem() {
    console.log('Initializing reviews system...');
    
    const addReviewBtn = document.getElementById('addReviewBtn');
    const reviewModal = document.getElementById('reviewModal');
    const closeReviewModal = document.getElementById('closeReviewModal');
    const reviewForm = document.getElementById('reviewForm');
    const stars = document.querySelectorAll('.star');
    const ratingInput = document.getElementById('reviewRating');

    console.log('Elements found:', {
        addReviewBtn: !!addReviewBtn,
        reviewModal: !!reviewModal,
        closeReviewModal: !!closeReviewModal,
        reviewForm: !!reviewForm,
        stars: stars.length,
        ratingInput: !!ratingInput
    });

    if (addReviewBtn && reviewModal) {
        addReviewBtn.addEventListener('click', () => {
            console.log('Add review button clicked');
            reviewModal.classList.add('active');
            document.body.style.overflow = 'hidden';
        });
    } else {
        console.error('Add review button or modal not found');
    }

    if (closeReviewModal) {
        closeReviewModal.addEventListener('click', () => {
            reviewModal.classList.remove('active');
            document.body.style.overflow = 'auto';
        });
    }

    if (reviewModal) {
        reviewModal.addEventListener('click', (e) => {
            if (e.target === reviewModal) {
                reviewModal.classList.remove('active');
                document.body.style.overflow = 'auto';
            }
        });
    }

    stars.forEach(star => {
        star.addEventListener('click', function() {
            const rating = this.getAttribute('data-rating');
            ratingInput.value = rating;
            updateStars(rating);
        });
        
        star.addEventListener('mouseover', function() {
            const rating = this.getAttribute('data-rating');
            updateStars(rating, false);
        });
        
        star.addEventListener('mouseout', function() {
            const currentRating = ratingInput.value;
            updateStars(currentRating, true);
        });
    });

    function updateStars(rating, permanent = true) {
        stars.forEach((star, index) => {
            if (index < rating) {
                star.textContent = '⭐';
                star.classList.add('active');
            } else {
                star.textContent = '☆';
                star.classList.remove('active');
            }
        });
    }

    if (reviewForm) {
        reviewForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            console.log('Review form submitted');
            const submitBtn = this.querySelector('button[type="submit"]');
            const originalText = submitBtn.textContent;
            submitBtn.textContent = 'Отправка...';
            submitBtn.disabled = true;
            const reviewData = {
                name: document.getElementById('reviewName').value.trim(),
                rating: document.getElementById('reviewRating').value,
                text: document.getElementById('reviewText').value.trim(),
                timestamp: new Date().toLocaleString('ru-RU', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                })
            };
            try {
                const success = await sendReviewToTelegram(reviewData);
                if (success) {
                    showNotification('✅ Спасибо за ваш отзыв! Мы его получили.', 'success');
                    
                    setTimeout(() => {
                        reviewModal.classList.remove('active');
                        document.body.style.overflow = 'auto';
                        reviewForm.reset();
                        updateStars('5', true);
                    }, 1500);
                } else {
                    showNotification('❌ Ошибка отправки. Попробуйте еще раз.', 'error');
                }
            } catch (error) {
                console.error('Ошибка:', error);
                showNotification('❌ Произошла ошибка. Попробуйте позже.', 'error');
            } finally {
                submitBtn.textContent = originalText;
                submitBtn.disabled = false;
            }
        });
    }

    const reviewStyles = document.createElement('style');
    reviewStyles.textContent = `
        .rating-stars {
            display: flex;
            gap: 8px;
            margin: 10px 0 20px 0;
        }
        .star {
            font-size: 2rem;
            cursor: pointer;
            transition: all 0.2s ease;
            text-shadow: 0 2px 4px rgba(0,0,0,0.2);
        }
        .star:hover {
            transform: scale(1.2);
        }
        .star.active {
            color: #ffeb3b !important;
        }
    `;
    document.head.appendChild(reviewStyles);
}

async function sendReviewToTelegram(reviewData) {
    const stars = '⭐'.repeat(reviewData.rating) + '☆'.repeat(5 - reviewData.rating);
    
    const message = `
📝 <b>Новый отзыв с сайта RR Auto Service</b>

👤 <b>Имя:</b> ${reviewData.name || 'Не указано'}
${stars} <b>Оценка:</b> ${reviewData.rating}/5
📅 <b>Дата:</b> ${reviewData.timestamp}

💬 <b>Отзыв:</b>
${reviewData.text}

🚗 <i>RR Auto Service</i>`;
    
    try {
        let allSuccess = true;
        
        // Отправляем отзыв всем администраторам
        for (const chatId of TELEGRAM_CHAT_IDS) {
            const response = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    chat_id: chatId,
                    text: message,
                    parse_mode: 'HTML',
                    disable_web_page_preview: true,
                    disable_notification: false
                })
            });
            
            const result = await response.json();
            
            if (result.ok) {
                console.log(`✅ Отзыв отправлен администратору ${chatId}`);
            } else {
                console.error(`❌ Ошибка отправки администратору ${chatId}:`, result);
                allSuccess = false;
            }
        }
        
        return allSuccess;
        
    } catch (error) {
        console.error('❌ Ошибка сети при отправке в Telegram:', error);
        showNotification('❌ Ошибка сети. Проверьте подключение к интернету', 'error');
        return false;
    }
}

function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        border-radius: 10px;
        color: white;
        font-weight: 600;
        z-index: 10000;
        max-width: 300px;
        box-shadow: 0 5px 15px rgba(0,0,0,0.3);
        transform: translateX(400px);
        transition: transform 0.3s ease;
        background: ${type === 'success' ? '#27ae60' : type === 'error' ? '#e74c3c' : '#3498db'};
    `;
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.transform = 'translateX(0)';
    }, 100);
    
    setTimeout(() => {
        notification.style.transform = 'translateX(400px)';
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 300);
    }, 4000);
}

function initErrorHandling(){
    window.addEventListener('error', function(e) {
        console.error('Произошла ошибка:', e.error);  
    });
}

function initMobileOptimization(){
    if ('ontouchstart' in window) {
        document.documentElement.classList.add('touch-device');
    }
    
    let lastTap = 0;
    document.addEventListener('touchend', function(e) {
        const currentTime = new Date().getTime();
        const tapLength = currentTime - lastTap;
        if (tapLength < 500 && tapLength > 0) {
            e.preventDefault();
        }
        lastTap = currentTime;
    });
}