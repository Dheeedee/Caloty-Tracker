/**
 * Caloty — Smart Calorie Tracker
 * Vanilla JavaScript with localStorage persistence
 */

(function () {
    'use strict';

    // ================================
    // Constants & Configuration
    // ================================
    const STORAGE_KEYS = {
        ENTRIES: 'caloty_entries',
        SETTINGS: 'caloty_settings',
    };

    const DEFAULT_SETTINGS = {
        calorieGoal: 2000,
        proteinGoal: 150,
        carbsGoal: 250,
        fatGoal: 65,
    };

    const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snacks'];

    const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    const CIRCUMFERENCE = 2 * Math.PI * 85; // ~534.07

    // ================================
    // State
    // ================================
    let currentDate = new Date();
    let settings = loadSettings();
    let allEntries = loadEntries();

    // ================================
    // DOM References
    // ================================
    const $ = (id) => document.getElementById(id);

    const dom = {
        headerDate: $('header-date'),
        btnPrevDay: $('btn-prev-day'),
        btnNextDay: $('btn-next-day'),
        btnToday: $('btn-today'),
        btnSettings: $('btn-settings'),
        btnAddEntry: $('btn-add-entry'),

        // Ring
        ringProgress: $('ring-progress'),
        ringConsumed: $('ring-consumed'),
        ringRemaining: $('ring-remaining'),
        statGoal: $('stat-goal'),
        statConsumed: $('stat-consumed'),
        statRemaining: $('stat-remaining'),

        // Macros
        macroProteinVal: $('macro-protein-val'),
        macroCarbsVal: $('macro-carbs-val'),
        macroFatVal: $('macro-fat-val'),
        macroBarProtein: $('macro-bar-protein'),
        macroBarCarbs: $('macro-bar-carbs'),
        macroBarFat: $('macro-bar-fat'),

        // Meal entries
        breakfastEntries: $('breakfast-entries'),
        lunchEntries: $('lunch-entries'),
        dinnerEntries: $('dinner-entries'),
        snacksEntries: $('snacks-entries'),
        breakfastCals: $('breakfast-cals'),
        lunchCals: $('lunch-cals'),
        dinnerCals: $('dinner-cals'),
        snacksCals: $('snacks-cals'),

        // Weekly
        weeklyChart: $('weekly-chart'),

        // Add Modal
        modalOverlay: $('modal-overlay'),
        entryForm: $('entry-form'),
        btnModalClose: $('btn-modal-close'),
        foodName: $('food-name'),
        foodCalories: $('food-calories'),
        foodMeal: $('food-meal'),
        foodProtein: $('food-protein'),
        foodCarbs: $('food-carbs'),
        foodFat: $('food-fat'),
        foodServing: $('food-serving'),
        btnSubmitEntry: $('btn-submit-entry'),

        // Settings Modal
        settingsOverlay: $('settings-overlay'),
        settingsForm: $('settings-form'),
        btnSettingsClose: $('btn-settings-close'),
        settingCalorieGoal: $('setting-calorie-goal'),
        settingProteinGoal: $('setting-protein-goal'),
        settingCarbsGoal: $('setting-carbs-goal'),
        settingFatGoal: $('setting-fat-goal'),
        btnClearData: $('btn-clear-data'),

        // Toast
        toastContainer: $('toast-container'),
    };

    // ================================
    // Inject SVG gradient for ring
    // ================================
    function injectRingGradient() {
        const svg = document.querySelector('.calorie-ring');
        if (!svg) return;
        const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
        const gradient = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
        gradient.setAttribute('id', 'ring-gradient');
        gradient.setAttribute('x1', '0%');
        gradient.setAttribute('y1', '0%');
        gradient.setAttribute('x2', '100%');
        gradient.setAttribute('y2', '100%');

        const stop1 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
        stop1.setAttribute('offset', '0%');
        stop1.setAttribute('stop-color', '#7c5cfc');

        const stop2 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
        stop2.setAttribute('offset', '100%');
        stop2.setAttribute('stop-color', '#f72585');

        gradient.appendChild(stop1);
        gradient.appendChild(stop2);
        defs.appendChild(gradient);
        svg.insertBefore(defs, svg.firstChild);
    }

    // ================================
    // LocalStorage Helpers
    // ================================
    function loadSettings() {
        try {
            const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
            return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : { ...DEFAULT_SETTINGS };
        } catch {
            return { ...DEFAULT_SETTINGS };
        }
    }

    function saveSettings() {
        localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    }

    function loadEntries() {
        try {
            const raw = localStorage.getItem(STORAGE_KEYS.ENTRIES);
            return raw ? JSON.parse(raw) : {};
        } catch {
            return {};
        }
    }

    function saveEntries() {
        localStorage.setItem(STORAGE_KEYS.ENTRIES, JSON.stringify(allEntries));
    }

    // ================================
    // Date Helpers
    // ================================
    function getDateKey(date) {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    function formatDate(date) {
        const options = { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' };
        return date.toLocaleDateString('en-US', options);
    }

    function isToday(date) {
        const today = new Date();
        return getDateKey(date) === getDateKey(today);
    }

    function addDays(date, days) {
        const result = new Date(date);
        result.setDate(result.getDate() + days);
        return result;
    }

    // ================================
    // Entry Helpers
    // ================================
    function getEntriesForDate(date) {
        const key = getDateKey(date);
        return allEntries[key] || [];
    }

    function setEntriesForDate(date, entries) {
        const key = getDateKey(date);
        if (entries.length === 0) {
            delete allEntries[key];
        } else {
            allEntries[key] = entries;
        }
        saveEntries();
    }

    function generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substring(2, 8);
    }

    // ================================
    // Dashboard Updates
    // ================================
    function updateDashboard() {
        const entries = getEntriesForDate(currentDate);

        // Calculate totals
        let totalCalories = 0;
        let totalProtein = 0;
        let totalCarbs = 0;
        let totalFat = 0;
        const mealCalories = { breakfast: 0, lunch: 0, dinner: 0, snacks: 0 };

        entries.forEach((entry) => {
            totalCalories += entry.calories || 0;
            totalProtein += entry.protein || 0;
            totalCarbs += entry.carbs || 0;
            totalFat += entry.fat || 0;
            mealCalories[entry.meal] = (mealCalories[entry.meal] || 0) + (entry.calories || 0);
        });

        const remaining = Math.max(0, settings.calorieGoal - totalCalories);
        const progress = Math.min(totalCalories / settings.calorieGoal, 1);

        // Update ring
        animateNumber(dom.ringConsumed, totalCalories);
        dom.ringRemaining.textContent = remaining > 0 ? `${remaining} left` : 'Goal reached! 🎉';
        dom.statGoal.textContent = settings.calorieGoal.toLocaleString();
        dom.statConsumed.textContent = totalCalories.toLocaleString();
        dom.statRemaining.textContent = remaining.toLocaleString();

        // Animate ring progress
        const offset = CIRCUMFERENCE - progress * CIRCUMFERENCE;
        dom.ringProgress.style.strokeDashoffset = offset;

        // Change ring color if over goal
        if (totalCalories > settings.calorieGoal) {
            dom.ringProgress.style.filter = 'drop-shadow(0 0 12px rgba(247, 37, 133, 0.5))';
        } else {
            dom.ringProgress.style.filter = 'drop-shadow(0 0 8px rgba(124, 92, 252, 0.3))';
        }

        // Update macros
        dom.macroProteinVal.textContent = `${Math.round(totalProtein)}g`;
        dom.macroCarbsVal.textContent = `${Math.round(totalCarbs)}g`;
        dom.macroFatVal.textContent = `${Math.round(totalFat)}g`;

        const proteinPercent = Math.min((totalProtein / settings.proteinGoal) * 100, 100);
        const carbsPercent = Math.min((totalCarbs / settings.carbsGoal) * 100, 100);
        const fatPercent = Math.min((totalFat / settings.fatGoal) * 100, 100);

        dom.macroBarProtein.style.width = `${proteinPercent}%`;
        dom.macroBarCarbs.style.width = `${carbsPercent}%`;
        dom.macroBarFat.style.width = `${fatPercent}%`;

        // Update meal calories
        dom.breakfastCals.textContent = `${mealCalories.breakfast} kcal`;
        dom.lunchCals.textContent = `${mealCalories.lunch} kcal`;
        dom.dinnerCals.textContent = `${mealCalories.dinner} kcal`;
        dom.snacksCals.textContent = `${mealCalories.snacks} kcal`;

        // Update header date
        dom.headerDate.textContent = isToday(currentDate) ? 'Today — ' + formatDate(currentDate) : formatDate(currentDate);
    }

    // ================================
    // Number Animation
    // ================================
    function animateNumber(element, target) {
        const current = parseInt(element.textContent) || 0;
        if (current === target) return;

        const duration = 600;
        const startTime = performance.now();

        function tick(now) {
            const elapsed = now - startTime;
            const progress = Math.min(elapsed / duration, 1);
            // Ease out cubic
            const eased = 1 - Math.pow(1 - progress, 3);
            const value = Math.round(current + (target - current) * eased);
            element.textContent = value;

            if (progress < 1) {
                requestAnimationFrame(tick);
            }
        }

        requestAnimationFrame(tick);
    }

    // ================================
    // Render Entries
    // ================================
    function renderEntries() {
        const entries = getEntriesForDate(currentDate);

        // Clear existing entries
        MEAL_TYPES.forEach((meal) => {
            const container = dom[`${meal}Entries`];
            container.innerHTML = '';
        });

        // Sort entries by time added (id is time-based)
        entries.forEach((entry) => {
            const container = dom[`${entry.meal}Entries`];
            if (!container) return;

            const item = document.createElement('div');
            item.className = 'entry-item';
            item.setAttribute('data-id', entry.id);

            const metaParts = [];
            if (entry.serving) metaParts.push(entry.serving);
            if (entry.protein) metaParts.push(`P: ${entry.protein}g`);
            if (entry.carbs) metaParts.push(`C: ${entry.carbs}g`);
            if (entry.fat) metaParts.push(`F: ${entry.fat}g`);

            const metaHtml = metaParts
                .map((part, i) => {
                    return (i > 0 ? '<span class="entry-meta-dot"></span>' : '') + `<span>${part}</span>`;
                })
                .join('');

            item.innerHTML = `
                <div class="entry-left">
                    <span class="entry-name">${escapeHtml(entry.name)}</span>
                    ${metaHtml ? `<div class="entry-meta">${metaHtml}</div>` : ''}
                </div>
                <div class="entry-right">
                    <span class="entry-calories">${entry.calories} kcal</span>
                    <button class="entry-delete" title="Delete entry" aria-label="Delete ${escapeHtml(entry.name)}">
                        <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
                    </button>
                </div>
            `;

            // Delete handler
            const deleteBtn = item.querySelector('.entry-delete');
            deleteBtn.addEventListener('click', () => deleteEntry(entry.id));

            container.appendChild(item);
        });
    }

    // ================================
    // Add Entry
    // ================================
    function addEntry(entryData) {
        const entries = getEntriesForDate(currentDate);
        const entry = {
            id: generateId(),
            name: entryData.name.trim(),
            calories: parseInt(entryData.calories) || 0,
            meal: entryData.meal,
            protein: parseFloat(entryData.protein) || 0,
            carbs: parseFloat(entryData.carbs) || 0,
            fat: parseFloat(entryData.fat) || 0,
            serving: entryData.serving.trim(),
            timestamp: Date.now(),
        };

        entries.push(entry);
        setEntriesForDate(currentDate, entries);
        renderEntries();
        updateDashboard();
        updateWeeklyChart();
        showToast(`Added "${entry.name}" — ${entry.calories} kcal`, 'success');
    }

    // ================================
    // Delete Entry
    // ================================
    function deleteEntry(id) {
        let entries = getEntriesForDate(currentDate);
        const entry = entries.find((e) => e.id === id);
        if (!entry) return;

        // Animate removal
        const itemEl = document.querySelector(`.entry-item[data-id="${id}"]`);
        if (itemEl) {
            itemEl.style.transition = 'all 0.3s ease';
            itemEl.style.opacity = '0';
            itemEl.style.transform = 'translateX(20px)';
            itemEl.style.maxHeight = itemEl.offsetHeight + 'px';

            setTimeout(() => {
                itemEl.style.maxHeight = '0';
                itemEl.style.padding = '0';
                itemEl.style.margin = '0';
                itemEl.style.borderBottom = 'none';
            }, 200);

            setTimeout(() => {
                entries = entries.filter((e) => e.id !== id);
                setEntriesForDate(currentDate, entries);
                renderEntries();
                updateDashboard();
                updateWeeklyChart();
                showToast(`Removed "${entry.name}"`, 'error');
            }, 400);
        } else {
            entries = entries.filter((e) => e.id !== id);
            setEntriesForDate(currentDate, entries);
            renderEntries();
            updateDashboard();
            updateWeeklyChart();
        }
    }

    // ================================
    // Weekly Chart
    // ================================
    function updateWeeklyChart() {
        dom.weeklyChart.innerHTML = '';

        const today = new Date();
        const todayKey = getDateKey(today);
        const currentKey = getDateKey(currentDate);

        // Get the start of the week (Sunday) that contains the current date
        const weekStart = new Date(currentDate);
        weekStart.setDate(weekStart.getDate() - weekStart.getDay());

        for (let i = 0; i < 7; i++) {
            const date = addDays(weekStart, i);
            const key = getDateKey(date);
            const entries = allEntries[key] || [];
            const totalCals = entries.reduce((sum, e) => sum + (e.calories || 0), 0);

            const isCurrentDay = key === currentKey;
            const isTodayDay = key === todayKey;
            const barHeight = settings.calorieGoal > 0 ? Math.min((totalCals / settings.calorieGoal) * 100, 100) : 0;
            const isOverGoal = totalCals > settings.calorieGoal;

            const dayEl = document.createElement('div');
            dayEl.className = 'chart-day';

            dayEl.innerHTML = `
                <span class="chart-cals">${totalCals > 0 ? totalCals : ''}</span>
                <div class="chart-bar-wrapper">
                    <div class="chart-bar ${isTodayDay ? 'today' : ''} ${isOverGoal ? 'over-goal' : ''}" style="height: ${Math.max(barHeight, 3)}%"></div>
                </div>
                <span class="chart-label ${isTodayDay ? 'today' : ''}">${DAY_LABELS[date.getDay()]}</span>
            `;

            // Make day clickable
            dayEl.style.cursor = 'pointer';
            dayEl.addEventListener('click', () => {
                currentDate = new Date(date);
                refresh();
            });

            if (isCurrentDay) {
                dayEl.style.opacity = '1';
            }

            dom.weeklyChart.appendChild(dayEl);
        }
    }

    // ================================
    // Modals
    // ================================
    function openModal(overlay) {
        overlay.classList.add('active');
        document.body.style.overflow = 'hidden';

        // Focus first input
        setTimeout(() => {
            const firstInput = overlay.querySelector('input, select');
            if (firstInput) firstInput.focus();
        }, 200);
    }

    function closeModal(overlay) {
        overlay.classList.remove('active');
        document.body.style.overflow = '';
    }

    function openAddModal() {
        dom.entryForm.reset();

        // Auto-select meal based on time of day
        const hour = new Date().getHours();
        if (hour < 11) {
            dom.foodMeal.value = 'breakfast';
        } else if (hour < 15) {
            dom.foodMeal.value = 'lunch';
        } else if (hour < 20) {
            dom.foodMeal.value = 'dinner';
        } else {
            dom.foodMeal.value = 'snacks';
        }

        openModal(dom.modalOverlay);
    }

    function openSettingsModal() {
        dom.settingCalorieGoal.value = settings.calorieGoal;
        dom.settingProteinGoal.value = settings.proteinGoal;
        dom.settingCarbsGoal.value = settings.carbsGoal;
        dom.settingFatGoal.value = settings.fatGoal;
        openModal(dom.settingsOverlay);
    }

    // ================================
    // Toast Notifications
    // ================================
    function showToast(message, type = 'success') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;

        const icon = type === 'success' ? '✓' : '✕';
        toast.innerHTML = `<span class="toast-icon">${icon}</span><span>${escapeHtml(message)}</span>`;

        dom.toastContainer.appendChild(toast);

        setTimeout(() => {
            toast.classList.add('removing');
            setTimeout(() => toast.remove(), 300);
        }, 2500);
    }

    // ================================
    // Utility
    // ================================
    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // ================================
    // Refresh all views
    // ================================
    function refresh() {
        updateDashboard();
        renderEntries();
        updateWeeklyChart();
    }

    // ================================
    // Event Listeners
    // ================================
    function bindEvents() {
        // Navigation
        dom.btnPrevDay.addEventListener('click', () => {
            currentDate = addDays(currentDate, -1);
            refresh();
        });

        dom.btnNextDay.addEventListener('click', () => {
            currentDate = addDays(currentDate, 1);
            refresh();
        });

        dom.btnToday.addEventListener('click', () => {
            currentDate = new Date();
            refresh();
        });

        // Add entry
        dom.btnAddEntry.addEventListener('click', openAddModal);

        // Close modals
        dom.btnModalClose.addEventListener('click', () => closeModal(dom.modalOverlay));
        dom.btnSettingsClose.addEventListener('click', () => closeModal(dom.settingsOverlay));

        // Click overlay to close
        dom.modalOverlay.addEventListener('click', (e) => {
            if (e.target === dom.modalOverlay) closeModal(dom.modalOverlay);
        });
        dom.settingsOverlay.addEventListener('click', (e) => {
            if (e.target === dom.settingsOverlay) closeModal(dom.settingsOverlay);
        });

        // Escape key to close modals
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                closeModal(dom.modalOverlay);
                closeModal(dom.settingsOverlay);
            }
        });

        // Submit entry form
        dom.entryForm.addEventListener('submit', (e) => {
            e.preventDefault();

            addEntry({
                name: dom.foodName.value,
                calories: dom.foodCalories.value,
                meal: dom.foodMeal.value,
                protein: dom.foodProtein.value,
                carbs: dom.foodCarbs.value,
                fat: dom.foodFat.value,
                serving: dom.foodServing.value,
            });

            closeModal(dom.modalOverlay);
        });

        // Settings
        dom.btnSettings.addEventListener('click', openSettingsModal);

        dom.settingsForm.addEventListener('submit', (e) => {
            e.preventDefault();

            settings.calorieGoal = parseInt(dom.settingCalorieGoal.value) || DEFAULT_SETTINGS.calorieGoal;
            settings.proteinGoal = parseInt(dom.settingProteinGoal.value) || DEFAULT_SETTINGS.proteinGoal;
            settings.carbsGoal = parseInt(dom.settingCarbsGoal.value) || DEFAULT_SETTINGS.carbsGoal;
            settings.fatGoal = parseInt(dom.settingFatGoal.value) || DEFAULT_SETTINGS.fatGoal;

            saveSettings();
            closeModal(dom.settingsOverlay);
            refresh();
            showToast('Settings saved!', 'success');
        });

        // Clear data
        dom.btnClearData.addEventListener('click', () => {
            if (confirm('Are you sure you want to clear ALL data? This cannot be undone.')) {
                localStorage.removeItem(STORAGE_KEYS.ENTRIES);
                localStorage.removeItem(STORAGE_KEYS.SETTINGS);
                allEntries = {};
                settings = { ...DEFAULT_SETTINGS };
                refresh();
                closeModal(dom.settingsOverlay);
                showToast('All data cleared', 'error');
            }
        });

        // Keyboard shortcut: 'n' to add new entry (when no modal open)
        document.addEventListener('keydown', (e) => {
            if (
                e.key === 'n' &&
                !e.ctrlKey &&
                !e.metaKey &&
                !e.altKey &&
                !dom.modalOverlay.classList.contains('active') &&
                !dom.settingsOverlay.classList.contains('active') &&
                document.activeElement.tagName !== 'INPUT' &&
                document.activeElement.tagName !== 'SELECT' &&
                document.activeElement.tagName !== 'TEXTAREA'
            ) {
                openAddModal();
            }
        });
    }

    // ================================
    // Init
    // ================================
    function init() {
        injectRingGradient();
        bindEvents();
        refresh();
    }

    // Start the app
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
