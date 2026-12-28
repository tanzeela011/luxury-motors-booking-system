/* ==========================================================================
   LUXURY MOTORS — Customer Dashboard Controller (Vanilla JavaScript)
   Connects to existing & new backend REST APIs via window.LuxuryMotorsAPI:
   - GET    /api/cars          (Browse Cars & Curated Showcase)
   - GET    /api/bookings      (Overview KPIs, My Bookings & Booking History)
   - POST   /api/bookings      (Book Test Drive modal)
   - PATCH  /api/bookings/:id/cancel (Cancel eligible bookings)
   - GET    /api/customer      (Welcome greeting & Profile)
   - PUT    /api/customer      (Save Profile changes)
   ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
  const api = window.LuxuryMotorsAPI;
  if (!api) return;

  const VIEW_META = {
    overview: { eyebrow: "Customer Portal", title: "Dashboard Overview" },
    "browse-cars": { eyebrow: "Latest Car Collection", title: "Browse Cars" },
    "my-bookings": { eyebrow: "Active Appointments", title: "My Bookings" },
    "booking-history": { eyebrow: "Booking Archive", title: "Booking History" },
    reviews: { eyebrow: "Customer Feedback", title: "Customer Reviews" },
    profile: { eyebrow: "Customer Profile", title: "My Profile" },
  };

  const state = {
    activeView: "overview",
    profile: null,
    allBookings: [],
    summary: { total: 0, pending: 0, approved: 0, completed: 0, cancelled: 0 },
    allCars: [],
    filteredCars: [],
    historyFilter: "all",
    pendingCancelBooking: null,
    carSearchTimer: null,
    carRequestSeq: 0,
  };

  // Core DOM refs
  const sidebar = document.getElementById("dashboardSidebar");
  const sidebarBackdrop = document.getElementById("sidebarBackdrop");
  const sidebarToggleBtn = document.getElementById("sidebarToggleBtn");
  const sidebarCloseBtn = document.getElementById("sidebarCloseBtn");
  const topbarEyebrow = document.getElementById("topbarEyebrow");
  const topbarTitle = document.getElementById("topbarTitle");
  const globalErrorBanner = document.getElementById("globalErrorBanner");
  const globalErrorTitle = document.getElementById("globalErrorTitle");
  const globalErrorMessage = document.getElementById("globalErrorMessage");
  const globalRetryBtn = document.getElementById("globalRetryBtn");
  const refreshAllBtn = document.getElementById("refreshAllBtn");
  const logoutBtn = document.getElementById("logoutBtn");
  const toastContainer = document.getElementById("toastContainer");

  // Booking modal refs
  const bookingModal = document.getElementById("bookingModal");
  const bookingForm = document.getElementById("bookingForm");
  const bookingFormAlert = document.getElementById("bookingFormAlert");
  const bookingSubmitBtn = document.getElementById("bookingSubmitBtn");

  // Cancel modal refs
  const cancelModal = document.getElementById("cancelModal");
  const cancelModalCarName = document.getElementById("cancelModalCarName");
  const cancelModalDate = document.getElementById("cancelModalDate");
  const cancelModalConfirmBtn = document.getElementById("cancelModalConfirmBtn");

  // Profile refs
  const profileForm = document.getElementById("profileForm");
  const profileAlert = document.getElementById("profileAlert");
  const profileSaveBtn = document.getElementById("profileSaveBtn");

  // Filter refs
  const carsFilterForm = document.getElementById("carsFilterForm");
  const dashSearchInput = document.getElementById("dashSearchInput");
  const dashBrandFilter = document.getElementById("dashBrandFilter");
  const dashSortSelect = document.getElementById("dashSortSelect");

  // Initialize navigation, modals, forms & load initial data
  initNavigation();
  initModals();
  initHistoryTabs();
  initCarFilters();
  initProfileForm();
  initBookingDateDefaults();

  const initialHash = window.location.hash.replace("#", "");
  if (VIEW_META[initialHash]) {
    switchView(initialHash, false);
  }

  loadDashboardData();

  /* ------------------------------------------------------------------------
     1. Navigation & Mobile Drawer
     ------------------------------------------------------------------------ */
  function initNavigation() {
    document.querySelectorAll("[data-view]").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchView(btn.dataset.view);
        closeSidebar();
      });
    });

    document.querySelectorAll("[data-nav-shortcut]").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchView(btn.dataset.navShortcut);
      });
    });

    sidebarToggleBtn?.addEventListener("click", openSidebar);
    sidebarCloseBtn?.addEventListener("click", closeSidebar);
    sidebarBackdrop?.addEventListener("click", closeSidebar);

    refreshAllBtn?.addEventListener("click", () => {
      loadDashboardData(true);
    });

    globalRetryBtn?.addEventListener("click", () => {
      hideGlobalError();
      loadDashboardData(true);
    });

    logoutBtn?.addEventListener("click", () => {
      closeSidebar();
      showToast(
        "Logout is currently a visual preview — authentication is not yet enabled.",
        "info"
      );
    });

    window.addEventListener("hashchange", () => {
      const hashView = window.location.hash.replace("#", "");
      if (VIEW_META[hashView] && hashView !== state.activeView) {
        switchView(hashView, false);
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      if (bookingModal && !bookingModal.hidden) closeBookingModal();
      else if (cancelModal && !cancelModal.hidden) closeCancelModal();
      else closeSidebar();
    });
  }

  function switchView(viewKey, updateHash = true) {
    if (!VIEW_META[viewKey]) return;
    state.activeView = viewKey;

    document.querySelectorAll(".view-section").forEach((section) => {
      section.classList.toggle("is-active", section.id === `view-${viewKey}`);
    });

    document.querySelectorAll(".nav-item[data-view]").forEach((item) => {
      const isActive = item.dataset.view === viewKey;
      item.classList.toggle("is-active", isActive);
      if (isActive) {
        item.setAttribute("aria-current", "page");
      } else {
        item.removeAttribute("aria-current");
      }
    });

    if (topbarEyebrow) topbarEyebrow.textContent = VIEW_META[viewKey].eyebrow;
    if (topbarTitle) topbarTitle.textContent = VIEW_META[viewKey].title;

    if (updateHash && window.location.hash !== `#${viewKey}`) {
      history.replaceState(null, "", `#${viewKey}`);
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openSidebar() {
    sidebar?.classList.add("is-open");
    sidebarBackdrop?.classList.add("is-open");
    sidebarToggleBtn?.setAttribute("aria-expanded", "true");
  }

  function closeSidebar() {
    sidebar?.classList.remove("is-open");
    sidebarBackdrop?.classList.remove("is-open");
    sidebarToggleBtn?.setAttribute("aria-expanded", "false");
  }

  /* ------------------------------------------------------------------------
     2. Initial & Refresh Data Loading
     ------------------------------------------------------------------------ */
  async function loadDashboardData(isManualRefresh = false) {
    hideGlobalError();
    if (refreshAllBtn) refreshAllBtn.disabled = true;

    const [profileRes, bookingsRes, carsRes] = await Promise.allSettled([
      api.getCustomerProfile(),
      api.getBookings(),
      api.getCars(),
    ]);

    const errors = [];

    if (profileRes.status === "fulfilled" && profileRes.value) {
      state.profile = profileRes.value;
      renderProfile(state.profile);
    } else if (profileRes.status === "rejected") {
      errors.push(profileRes.reason?.message || "Failed to load customer profile.");
      renderProfileFallback();
    }

    if (bookingsRes.status === "fulfilled" && bookingsRes.value) {
      state.allBookings = bookingsRes.value.bookings || [];
      state.summary = bookingsRes.value.summary || computeSummary(state.allBookings);
      renderBookingKPIs(state.summary);
      renderOverviewUpcoming();
      renderMyBookings();
      renderBookingHistory();
    } else if (bookingsRes.status === "rejected") {
      const msg = bookingsRes.reason?.message || "Failed to load bookings.";
      errors.push(msg);
      renderBookingKPIs({ total: 0, pending: 0, approved: 0, completed: 0, cancelled: 0 });
      renderSectionError("overviewUpcomingContainer", "Unable to Load Bookings", msg);
      renderSectionError("myBookingsContainer", "Unable to Load Bookings", msg);
      renderSectionError("bookingHistoryContainer", "Unable to Load History", msg);
    }

    if (carsRes.status === "fulfilled") {
      state.allCars = carsRes.value || [];
      populateBrandFilter(state.allCars);
      renderOverviewCars(state.allCars);
      // Respect current filter selections on refresh
      if (hasActiveCarFilters()) {
        await fetchFilteredCars();
      } else {
        state.filteredCars = state.allCars;
        renderBrowseCars(state.filteredCars);
      }
    } else if (carsRes.status === "rejected") {
      const msg = carsRes.reason?.message || "Failed to load vehicles.";
      errors.push(msg);
      renderSectionError("overviewCarsContainer", "Unable to Load Vehicles", msg);
      renderCarsError(msg);
    }

    if (errors.length > 0) {
      showGlobalError("Unable to Reach All Services", errors[0]);
    } else if (isManualRefresh) {
      showToast("Dashboard data refreshed.", "success");
    }

    if (refreshAllBtn) refreshAllBtn.disabled = false;
  }

  function computeSummary(bookings) {
    return bookings.reduce(
      (acc, item) => {
        acc.total += 1;
        if (item.status === "Pending") acc.pending += 1;
        else if (item.status === "Approved") acc.approved += 1;
        else if (item.status === "Completed") acc.completed += 1;
        else if (item.status === "Cancelled") acc.cancelled += 1;
        return acc;
      },
      { total: 0, pending: 0, approved: 0, completed: 0, cancelled: 0 }
    );
  }

  /* ------------------------------------------------------------------------
     3. Render Overview KPIs, Upcoming Bookings & Curated Cars
     ------------------------------------------------------------------------ */
  function renderBookingKPIs(summary) {
    setText("kpiTotal", summary.total);
    setText("kpiPending", summary.pending);
    setText("kpiApproved", summary.approved);
    setText("kpiCompleted", summary.completed);

    const activeCount = (summary.pending || 0) + (summary.approved || 0);
    const badge = document.getElementById("sidebarActiveCount");
    if (badge) {
      badge.textContent = String(activeCount);
      badge.hidden = activeCount === 0;
    }
  }

  function renderOverviewUpcoming() {
    const container = document.getElementById("overviewUpcomingContainer");
    if (!container) return;

    const upcoming = state.allBookings
      .filter((b) => b.status === "Pending" || b.status === "Approved")
      .slice(0, 4);

    if (upcoming.length === 0) {
      container.innerHTML = `
        <div class="state-box">
          <h4 class="state-box__title">No Upcoming Test Drives</h4>
          <p class="state-box__text">Explore our curated inventory and schedule your next private driving experience.</p>
          <button type="button" class="btn btn--gold btn--sm" data-inline-nav="browse-cars">Browse Cars</button>
        </div>
      `;
      container.querySelector("[data-inline-nav]")?.addEventListener("click", () => {
        switchView("browse-cars");
      });
      return;
    }

    const rows = upcoming
      .map((booking) => {
        const car = booking.car || {};
        const name = `${car.brand || ""} ${car.model || "Luxury Vehicle"}`.trim();
        return `
          <tr>
            <td>
              <div class="table-vehicle">
                <img
                  src="${api.escapeHtml(car.image || "images/hero-car.jpg")}"
                  alt="${api.escapeHtml(name)}"
                  class="table-vehicle__img"
                />
                <div>
                  <div class="table-vehicle__brand">${api.escapeHtml(car.brand || "Luxury Car Motors Booking System")}</div>
                  <div class="table-vehicle__name">${api.escapeHtml(car.model || "Vehicle")}</div>
                </div>
              </div>
            </td>
            <td>
              <div>${api.escapeHtml(formatDate(booking.date))}</div>
              <div class="table-subtext">${api.escapeHtml(booking.time)}</div>
            </td>
            <td>${renderStatusBadge(booking.status)}</td>
          </tr>
        `;
      })
      .join("");

    container.innerHTML = `
      <div class="table-wrap">
        <table class="data-table data-table--compact">
          <thead>
            <tr>
              <th>Vehicle</th>
              <th>Schedule</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  }

  function renderOverviewCars(cars) {
    const container = document.getElementById("overviewCarsContainer");
    if (!container) return;

    const showcase = cars.filter((c) => c.featured).slice(0, 3);
    const list = showcase.length > 0 ? showcase : cars.slice(0, 3);

    if (list.length === 0) {
      container.innerHTML = `
        <div class="state-box">
          <p class="state-box__text">No vehicles are currently available in the database.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = list
      .map(
        (car) => `
        <div class="mini-car-item">
          <img
            src="${api.escapeHtml(car.image || "images/hero-car.jpg")}"
            alt="${api.escapeHtml(car.brand)} ${api.escapeHtml(car.model)}"
            class="mini-car-item__img"
          />
          <div class="mini-car-item__body">
            <div class="mini-car-item__brand">${api.escapeHtml(car.brand)}</div>
            <div class="mini-car-item__title">${api.escapeHtml(car.model)}</div>
            <div class="mini-car-item__price">${api.formatPrice(car.price)}</div>
          </div>
          <button
            type="button"
            class="btn btn--outline-navy btn--sm"
            data-book-car-id="${api.escapeHtml(car.id)}"
          >
            Book
          </button>
        </div>
      `
      )
      .join("");

    bindBookButtons(container);
  }

  /* ------------------------------------------------------------------------
     4. Browse Cars (reuses GET /api/cars with search, brand, sort)
     ------------------------------------------------------------------------ */
  function initCarFilters() {
    if (!carsFilterForm) return;

    dashSearchInput?.addEventListener("input", () => {
      window.clearTimeout(state.carSearchTimer);
      state.carSearchTimer = window.setTimeout(fetchFilteredCars, 250);
    });

    dashBrandFilter?.addEventListener("change", fetchFilteredCars);
    dashSortSelect?.addEventListener("change", fetchFilteredCars);

    carsFilterForm.addEventListener("submit", (event) => {
      event.preventDefault();
      window.clearTimeout(state.carSearchTimer);
      fetchFilteredCars();
    });

    carsFilterForm.addEventListener("reset", () => {
      window.clearTimeout(state.carSearchTimer);
      window.setTimeout(() => {
        if (dashBrandFilter) dashBrandFilter.value = "all";
        if (dashSortSelect) dashSortSelect.value = "featured";
        fetchFilteredCars();
      }, 0);
    });
  }

  function hasActiveCarFilters() {
    const search = (dashSearchInput?.value || "").trim();
    const brand = dashBrandFilter?.value || "all";
    const sort = dashSortSelect?.value || "featured";
    return Boolean(search) || brand !== "all" || sort !== "featured";
  }

  function populateBrandFilter(cars) {
    if (!dashBrandFilter) return;
    const current = dashBrandFilter.value || "all";
    const brands = Array.from(new Set(cars.map((car) => car.brand))).sort((a, b) =>
      a.localeCompare(b)
    );

    dashBrandFilter.innerHTML = `<option value="all">All Brands</option>`;
    brands.forEach((brand) => {
      const option = document.createElement("option");
      option.value = brand;
      option.textContent = brand;
      dashBrandFilter.appendChild(option);
    });

    if (brands.includes(current)) {
      dashBrandFilter.value = current;
    }
  }

  async function fetchFilteredCars() {
    const grid = document.getElementById("dashCarsGrid");
    if (!grid) return;

    const reqSeq = ++state.carRequestSeq;
    const search = (dashSearchInput?.value || "").trim();
    const brand = dashBrandFilter?.value || "all";
    const sort = dashSortSelect?.value || "featured";

    grid.innerHTML = `
      <div class="state-box state-box--full">
        <span class="spinner" aria-hidden="true"></span>
        <p>Updating vehicle showcase...</p>
      </div>
    `;

    try {
      const cars = await api.getCars({ search, brand, sort });
      if (reqSeq !== state.carRequestSeq) return;
      state.filteredCars = cars;
      renderBrowseCars(cars);
    } catch (error) {
      if (reqSeq !== state.carRequestSeq) return;
      renderCarsError(error.message);
    }
  }

  function renderBrowseCars(cars) {
    const grid = document.getElementById("dashCarsGrid");
    setText("carsResultCount", cars.length);
    if (!grid) return;

    if (cars.length === 0) {
      grid.innerHTML = `
        <div class="state-box state-box--full">
          <h3 class="state-box__title">No Matching Vehicles</h3>
          <p class="state-box__text">Try adjusting your search keywords or selecting another brand.</p>
          <button type="button" class="btn btn--outline-navy btn--sm" id="resetCarsEmptyBtn">
            Clear Filters
          </button>
        </div>
      `;
      document.getElementById("resetCarsEmptyBtn")?.addEventListener("click", () => {
        carsFilterForm?.reset();
      });
      return;
    }

    const esc = api.escapeHtml;
    grid.innerHTML = cars
      .map(
        (car) => `
        <article class="car-card">
          <div class="car-card__media">
            <img
              src="${esc(car.image || "images/hero-car.jpg")}"
              alt="${esc(car.year)} ${esc(car.brand)} ${esc(car.model)}"
              class="car-card__img"
            />
            ${car.badge ? `<span class="car-card__badge">${esc(car.badge)}</span>` : ""}
          </div>
          <div class="car-card__body">
            <span class="car-card__brand">${esc(car.brand)}</span>
            <h3 class="car-card__title">${esc(car.model)}</h3>
            <div class="car-card__dealership">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
                <circle cx="12" cy="10" r="2.5" />
              </svg>
              <span>${esc(car.location || "Karachi Motors")}</span>
            </div>
            <div class="car-card__meta-row">
              <span>${esc(car.year)}</span>
              <span>${esc(car.mileage || "Delivery mi")}</span>
              <span>${esc(car.shortTransmission || car.transmission || "Automatic")}</span>
            </div>
            <div class="car-card__price-wrap">
              <span class="car-card__price-label">Guide Price</span>
              <span class="car-card__price">${api.formatPrice(car.price)}</span>
            </div>
            <div class="car-card__actions">
              <a
                href="car-details.html?id=${encodeURIComponent(car.id)}"
                class="btn btn--outline-navy btn--sm"
              >
                View Details
              </a>
              <button
                type="button"
                class="btn btn--gold btn--sm"
                data-book-car-id="${esc(car.id)}"
              >
                Book Test Drive
              </button>
            </div>
          </div>
        </article>
      `
      )
      .join("");

    bindBookButtons(grid);
  }

  function renderCarsError(message) {
    const grid = document.getElementById("dashCarsGrid");
    setText("carsResultCount", 0);
    if (!grid) return;
    grid.innerHTML = `
      <div class="state-box state-box--full" role="alert">
        <h3 class="state-box__title">Unable to Load Vehicles</h3>
        <p class="state-box__text">${api.escapeHtml(message)}</p>
        <button type="button" class="btn btn--navy btn--sm" id="retryDashCarsBtn">Try Again</button>
      </div>
    `;
    document.getElementById("retryDashCarsBtn")?.addEventListener("click", () => {
      loadDashboardData(true);
    });
  }

  function bindBookButtons(scope) {
    scope.querySelectorAll("[data-book-car-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const carId = btn.dataset.bookCarId;
        const car =
          state.filteredCars.find((item) => String(item.id) === String(carId)) ||
          state.allCars.find((item) => String(item.id) === String(carId));
        if (car) openBookingModal(car);
      });
    });
  }

  /* ------------------------------------------------------------------------
     5. My Bookings (Active: Pending & Approved)
     ------------------------------------------------------------------------ */
  function renderMyBookings() {
    const container = document.getElementById("myBookingsContainer");
    if (!container) return;

    const activeBookings = state.allBookings.filter(
      (b) => b.status === "Pending" || b.status === "Approved"
    );

    if (activeBookings.length === 0) {
      container.innerHTML = `
        <div class="state-box">
          <h3 class="state-box__title">No Active Bookings</h3>
          <p class="state-box__text">You don't have any pending or approved test-drive bookings right now.</p>
          <button type="button" class="btn btn--gold btn--sm" id="emptyBookingsBrowseBtn">
            Browse Available Cars
          </button>
        </div>
      `;
      document.getElementById("emptyBookingsBrowseBtn")?.addEventListener("click", () => {
        switchView("browse-cars");
      });
      return;
    }

    container.innerHTML = buildBookingsTableMarkup(activeBookings, true);

    container.querySelectorAll("[data-cancel-booking-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const booking = state.allBookings.find(
          (item) => String(item.id) === String(btn.dataset.cancelBookingId)
        );
        if (booking) openCancelModal(booking);
      });
    });
  }

  /* ------------------------------------------------------------------------
     6. Booking History (Closed: Completed & Cancelled)
     ------------------------------------------------------------------------ */
  function initHistoryTabs() {
    document.querySelectorAll("[data-history-filter]").forEach((tab) => {
      tab.addEventListener("click", () => {
        state.historyFilter = tab.dataset.historyFilter;
        document.querySelectorAll("[data-history-filter]").forEach((item) => {
          const active = item === tab;
          item.classList.toggle("is-active", active);
          item.setAttribute("aria-selected", String(active));
        });
        renderBookingHistory();
      });
    });
  }

  function renderBookingHistory() {
    const container = document.getElementById("bookingHistoryContainer");
    if (!container) return;

    const closed = state.allBookings.filter(
      (b) => b.status === "Completed" || b.status === "Cancelled"
    );
    const filtered =
      state.historyFilter === "all"
        ? closed
        : closed.filter((b) => b.status === state.historyFilter);

    if (filtered.length === 0) {
      const label =
        state.historyFilter === "all"
          ? "No past test drives or cancelled bookings are on record yet."
          : `No ${state.historyFilter.toLowerCase()} bookings found in your history.`;
      container.innerHTML = `
        <div class="state-box">
          <h3 class="state-box__title">History is Empty</h3>
          <p class="state-box__text">${api.escapeHtml(label)}</p>
        </div>
      `;
      return;
    }

    container.innerHTML = buildBookingsTableMarkup(filtered, false);
  }

  function buildBookingsTableMarkup(bookings, allowCancel) {
    const esc = api.escapeHtml;
    const rows = bookings
      .map((booking) => {
        const car = booking.car || {};
        const carLink = car.id ? `car-details.html?id=${encodeURIComponent(car.id)}` : null;
        const fullName = `${car.brand || ""} ${car.model || "Removed Vehicle"}`.trim();
        const eligible = booking.status === "Pending" || booking.status === "Approved";

        return `
          <tr>
            <td>
              <div class="table-vehicle">
                <img
                  src="${esc(car.image || "images/hero-car.jpg")}"
                  alt="${esc(fullName)}"
                  class="table-vehicle__img"
                />
                <div>
                  <div class="table-vehicle__brand">${esc(car.brand || "Luxury Car Motors Booking System")}</div>
                  ${
                    carLink
                      ? `<a href="${carLink}" class="table-vehicle__name">${esc(car.model || "Vehicle")}</a>`
                      : `<span class="table-vehicle__name">${esc(car.model || "Removed Vehicle")}</span>`
                  }
                </div>
              </div>
            </td>
            <td>
              <div>${esc(booking.dealership || car.location || "—")}</div>
              ${booking.notes ? `<div class="table-subtext">${esc(truncate(booking.notes, 48))}</div>` : ""}
            </td>
            <td>
              <div>${esc(formatDate(booking.date))}</div>
              <div class="table-subtext">${esc(booking.time)}</div>
            </td>
            <td>${renderStatusBadge(booking.status)}</td>
            ${
              allowCancel
                ? `<td>
                    ${
                      eligible
                        ? `<button
                            type="button"
                            class="btn btn--danger-outline btn--sm"
                            data-cancel-booking-id="${esc(booking.id)}"
                          >
                            Cancel
                          </button>`
                        : `<span class="table-subtext">—</span>`
                    }
                  </td>`
                : ""
            }
          </tr>
        `;
      })
      .join("");

    return `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Vehicle</th>
              <th>Dealership</th>
              <th>Date &amp; Time</th>
              <th>Status</th>
              ${allowCancel ? "<th>Action</th>" : ""}
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  }

  /* ------------------------------------------------------------------------
     7. Modals (Book Test Drive & Cancel Confirmation)
     ------------------------------------------------------------------------ */
  function initModals() {
    document.getElementById("bookingModalClose")?.addEventListener("click", closeBookingModal);
    document.getElementById("bookingCancelBtn")?.addEventListener("click", closeBookingModal);
    bookingModal?.addEventListener("click", (e) => {
      if (e.target === bookingModal) closeBookingModal();
    });

    document.getElementById("cancelModalKeepBtn")?.addEventListener("click", closeCancelModal);
    cancelModal?.addEventListener("click", (e) => {
      if (e.target === cancelModal) closeCancelModal();
    });

    cancelModalConfirmBtn?.addEventListener("click", handleConfirmCancel);
    bookingForm?.addEventListener("submit", handleBookingSubmit);
  }

  function initBookingDateDefaults() {
    const dateInput = document.getElementById("bookingDate");
    if (!dateInput) return;
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);

    dateInput.min = toISODate(today);
    dateInput.value = toISODate(tomorrow);
  }

  function openBookingModal(car) {
    if (!bookingModal || !bookingForm) return;
    clearFormErrors(bookingForm);
    hideBanner(bookingFormAlert);

    document.getElementById("bookingCarId").value = car.id;
    document.getElementById("bookingCarImg").src = car.image || "images/hero-car.jpg";
    document.getElementById("bookingCarImg").alt = `${car.brand} ${car.model}`;
    setText("bookingCarBrand", car.brand);
    setText("bookingCarModel", car.model);
    setText("bookingCarPrice", api.formatPrice(car.price));

    const dealershipSelect = document.getElementById("bookingDealership");
    if (dealershipSelect) {
      ensureSelectOption(dealershipSelect, car.location);
      dealershipSelect.value =
        car.location || state.profile?.preferredDealership || "Karachi Motors";
    }

    document.getElementById("bookingCustomerName").value = state.profile?.fullName || "";
    document.getElementById("bookingCustomerEmail").value = state.profile?.email || "";
    document.getElementById("bookingCustomerPhone").value = state.profile?.phone || "";
    document.getElementById("bookingNotes").value = "";

    bookingModal.hidden = false;
    document.getElementById("bookingDate")?.focus();
  }

  function closeBookingModal() {
    if (bookingModal) bookingModal.hidden = true;
  }

  async function handleBookingSubmit(event) {
    event.preventDefault();
    if (!bookingForm) return;

    clearFormErrors(bookingForm);
    hideBanner(bookingFormAlert);

    const payload = {
      carId: document.getElementById("bookingCarId").value,
      dealership: document.getElementById("bookingDealership").value,
      date: document.getElementById("bookingDate").value,
      time: document.getElementById("bookingTime").value,
      customerName: document.getElementById("bookingCustomerName").value.trim(),
      customerEmail: document.getElementById("bookingCustomerEmail").value.trim(),
      customerPhone: document.getElementById("bookingCustomerPhone").value.trim(),
      notes: document.getElementById("bookingNotes").value.trim(),
    };

    let valid = true;
    if (!payload.date) {
      setFieldError(document.getElementById("bookingDate"), "Please choose a preferred date.");
      valid = false;
    }
    if (payload.customerName.length < 2) {
      setFieldError(
        document.getElementById("bookingCustomerName"),
        "Please enter your full name."
      );
      valid = false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(payload.customerEmail)) {
      setFieldError(
        document.getElementById("bookingCustomerEmail"),
        "Please enter a valid email address."
      );
      valid = false;
    }

    if (!valid) return;

    bookingSubmitBtn.disabled = true;
    bookingSubmitBtn.textContent = "Submitting...";

    try {
      const created = await api.createBooking(payload);
      state.allBookings.unshift(created);
      state.summary = computeSummary(state.allBookings);

      renderBookingKPIs(state.summary);
      renderOverviewUpcoming();
      renderMyBookings();
      renderBookingHistory();

      closeBookingModal();
      showToast(
        `Test drive requested for ${created.car?.brand || ""} ${created.car?.model || "vehicle"}.`,
        "success"
      );
      switchView("my-bookings");
    } catch (error) {
      showBanner(bookingFormAlert, error.message, "error");
    } finally {
      bookingSubmitBtn.disabled = false;
      bookingSubmitBtn.textContent = "Confirm Booking Request";
    }
  }

  function openCancelModal(booking) {
    state.pendingCancelBooking = booking;
    const car = booking.car || {};
    setText("cancelModalCarName", `${car.brand || ""} ${car.model || "this vehicle"}`.trim());
    setText("cancelModalDate", `${formatDate(booking.date)} at ${booking.time}`);
    if (cancelModal) cancelModal.hidden = false;
    cancelModalConfirmBtn?.focus();
  }

  function closeCancelModal() {
    state.pendingCancelBooking = null;
    if (cancelModal) cancelModal.hidden = true;
  }

  async function handleConfirmCancel() {
    const booking = state.pendingCancelBooking;
    if (!booking) return;

    cancelModalConfirmBtn.disabled = true;
    cancelModalConfirmBtn.textContent = "Cancelling...";

    try {
      const updated = await api.cancelBooking(booking.id);
      state.allBookings = state.allBookings.map((item) =>
        String(item.id) === String(updated.id) ? updated : item
      );
      state.summary = computeSummary(state.allBookings);

      renderBookingKPIs(state.summary);
      renderOverviewUpcoming();
      renderMyBookings();
      renderBookingHistory();

      closeCancelModal();
      showToast("Your booking has been cancelled.", "success");
    } catch (error) {
      closeCancelModal();
      showToast(error.message, "error");
    } finally {
      cancelModalConfirmBtn.disabled = false;
      cancelModalConfirmBtn.textContent = "Yes, Cancel";
    }
  }

  /* ------------------------------------------------------------------------
     8. My Profile (Display & Edit via GET / PUT /api/customer)
     ------------------------------------------------------------------------ */
  function renderProfile(profile) {
    const name = profile.fullName || "Valued Customer";
    const firstName = name.split(" ")[0] || name;
    const initials = getInitials(name);

    setText("welcomeName", firstName);
    setText("welcomeDealership", profile.preferredDealership || "Karachi Motors");
    setText("welcomeTier", profile.membershipTier || "Valued Customer");

    setText("sidebarAvatar", initials);
    setText("sidebarClientName", name);
    setText("sidebarClientTier", profile.membershipTier || "Valued Customer");

    setText("profileAvatar", initials);
    setText("profileCardName", name);
    setText("profileCardTier", profile.membershipTier || "Valued Customer");
    setText("profileCardEmail", profile.email || "—");
    setText("profileCardPhone", profile.phone || "Not provided");
    setText("profileCardDealership", profile.preferredDealership || "—");
    setText("profileCardSince", profile.memberSince || "2024");

    populateProfileForm(profile);
  }

  function renderProfileFallback() {
    setText("sidebarClientName", "Customer Account");
    setText("profileCardName", "Unavailable");
  }

  function populateProfileForm(profile) {
    if (!profileForm || !profile) return;
    document.getElementById("profileFullName").value = profile.fullName || "";
    document.getElementById("profileEmail").value = profile.email || "";
    document.getElementById("profilePhone").value = profile.phone || "";
    document.getElementById("profileAddress").value = profile.address || "";
    document.getElementById("profileNotes").value = profile.notes || "";

    const dealershipSelect = document.getElementById("profileDealership");
    if (dealershipSelect) {
      ensureSelectOption(dealershipSelect, profile.preferredDealership);
      dealershipSelect.value =
        profile.preferredDealership || "Karachi Motors";
    }
  }

  function initProfileForm() {
    if (!profileForm) return;

    document.getElementById("profileResetBtn")?.addEventListener("click", () => {
      clearFormErrors(profileForm);
      hideBanner(profileAlert);
      if (state.profile) {
        populateProfileForm(state.profile);
        showToast("Reverted unsaved profile changes.", "info");
      }
    });

    profileForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      clearFormErrors(profileForm);
      hideBanner(profileAlert);

      const payload = {
        fullName: document.getElementById("profileFullName").value.trim(),
        email: document.getElementById("profileEmail").value.trim(),
        phone: document.getElementById("profilePhone").value.trim(),
        preferredDealership: document.getElementById("profileDealership").value,
        address: document.getElementById("profileAddress").value.trim(),
        notes: document.getElementById("profileNotes").value.trim(),
      };

      let valid = true;
      if (payload.fullName.length < 2) {
        setFieldError(
          document.getElementById("profileFullName"),
          "Full name must be at least 2 characters."
        );
        valid = false;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(payload.email)) {
        setFieldError(
          document.getElementById("profileEmail"),
          "Please enter a valid email address."
        );
        valid = false;
      }
      if (!valid) return;

      profileSaveBtn.disabled = true;
      profileSaveBtn.textContent = "Saving...";

      try {
        const updated = await api.updateCustomerProfile(payload);
        state.profile = updated;
        renderProfile(updated);
        showBanner(profileAlert, "Your profile has been updated successfully.", "success");
        showToast("Profile saved.", "success");
      } catch (error) {
        showBanner(profileAlert, error.message, "error");
      } finally {
        profileSaveBtn.disabled = false;
        profileSaveBtn.textContent = "Save Profile";
      }
    });
  }

  /* ------------------------------------------------------------------------
     9. Shared UI Helpers
     ------------------------------------------------------------------------ */
  function renderStatusBadge(status) {
    const key = String(status || "Pending").toLowerCase();
    return `<span class="status-badge status-badge--${api.escapeHtml(key)}">${api.escapeHtml(
      status || "Pending"
    )}</span>`;
  }

  function renderSectionError(containerId, title, message) {
    const el = document.getElementById(containerId);
    if (!el) return;
    el.innerHTML = `
      <div class="state-box" role="alert">
        <h4 class="state-box__title">${api.escapeHtml(title)}</h4>
        <p class="state-box__text">${api.escapeHtml(message)}</p>
      </div>
    `;
  }

  function showGlobalError(title, message) {
    if (!globalErrorBanner) return;
    if (globalErrorTitle) globalErrorTitle.textContent = title;
    if (globalErrorMessage) globalErrorMessage.textContent = message;
    globalErrorBanner.hidden = false;
  }

  function hideGlobalError() {
    if (globalErrorBanner) globalErrorBanner.hidden = true;
  }

  function showBanner(el, message, type = "info") {
    if (!el) return;
    el.className = `banner banner--${type}`;
    el.textContent = message;
    el.hidden = false;
  }

  function hideBanner(el) {
    if (!el) return;
    el.hidden = true;
    el.textContent = "";
  }

  function showToast(message, type = "info") {
    if (!toastContainer) return;
    const toast = document.createElement("div");
    toast.className = `toast toast--${type}`;
    toast.textContent = message;
    toastContainer.appendChild(toast);

    window.setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transition = "opacity 0.25s ease";
      window.setTimeout(() => toast.remove(), 260);
    }, 3600);
  }

  function clearFormErrors(form) {
    form.querySelectorAll(".field.is-invalid").forEach((el) => el.classList.remove("is-invalid"));
    form.querySelectorAll(".field__error").forEach((el) => el.remove());
  }

  function setFieldError(input, message) {
    if (!input) return;
    const wrap = input.closest(".field");
    if (!wrap) return;
    wrap.classList.add("is-invalid");
    const err = document.createElement("span");
    err.className = "field__error";
    err.textContent = message;
    wrap.appendChild(err);
  }

  function ensureSelectOption(selectEl, value) {
    if (!selectEl || !value) return;
    const exists = Array.from(selectEl.options).some((opt) => opt.value === value);
    if (!exists) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = value;
      selectEl.appendChild(option);
    }
  }

  function formatDate(dateStr) {
    if (!dateStr) return "—";
    const parsed = new Date(`${dateStr}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return dateStr;
    return parsed.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  function toISODate(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, "0");
    const d = String(dateObj.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function getInitials(name) {
    const parts = String(name || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (parts.length === 0) return "LM";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function truncate(text, maxLen) {
    const str = String(text || "");
    return str.length > maxLen ? `${str.slice(0, maxLen - 1)}…` : str;
  }

  function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  }
});
