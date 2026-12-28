/* ==========================================================================
   LUXURY MOTORS — Admin Dashboard Controller (Vanilla JavaScript)
   Reuses window.LuxuryMotorsAPI:
   - GET/POST/PUT/DELETE /api/cars
   - GET                 /api/bookings
   - PATCH               /api/bookings/:id/status
   - GET                 /api/customers (read-only deduplicated directory)
   Note: Authentication is intentionally excluded (demonstration portal).
   ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
  const api = window.LuxuryMotorsAPI;
  if (!api) return;

  const VIEW_META = {
    overview: { eyebrow: "Executive Operations", title: "Admin Dashboard" },
    cars: { eyebrow: "Car Management", title: "Manage Cars" },
    bookings: { eyebrow: "Booking Management", title: "Manage Bookings" },
    customers: { eyebrow: "Customer Directory", title: "Manage Customers" },
    dealerships: { eyebrow: "Dealership Network", title: "Manage Dealerships" },
    schedules: { eyebrow: "Schedule Management", title: "Manage Schedules" },
    reviews: { eyebrow: "Review Moderation", title: "Manage Reviews" },
  };

  const DEFAULT_TIME_SLOTS = [
    "09:30 AM",
    "10:30 AM",
    "11:30 AM",
    "01:00 PM",
    "02:30 PM",
    "04:00 PM",
    "05:15 PM",
  ];

  const state = {
    activeView: "overview",
    cars: [],
    bookings: [],
    customers: [],
    summary: { total: 0, pending: 0, approved: 0, completed: 0, cancelled: 0 },
    bookingStatusFilter: "all",
    pendingConfirmAction: null,
  };

  // Layout refs
  const sidebar = document.getElementById("adminSidebar");
  const sidebarBackdrop = document.getElementById("sidebarBackdrop");
  const sidebarToggleBtn = document.getElementById("sidebarToggleBtn");
  const sidebarCloseBtn = document.getElementById("sidebarCloseBtn");
  const topbarEyebrow = document.getElementById("topbarEyebrow");
  const topbarTitle = document.getElementById("topbarTitle");
  const refreshAllBtn = document.getElementById("refreshAllBtn");
  const globalErrorBanner = document.getElementById("globalErrorBanner");
  const globalErrorTitle = document.getElementById("globalErrorTitle");
  const globalErrorMessage = document.getElementById("globalErrorMessage");
  const toastContainer = document.getElementById("toastContainer");

  // Car modal refs
  const carModal = document.getElementById("carModal");
  const adminCarForm = document.getElementById("adminCarForm");
  const carModalTitle = document.getElementById("carModalTitle");
  const carModalAlert = document.getElementById("carModalAlert");
  const carModalSaveBtn = document.getElementById("carModalSaveBtn");
  const adminCarImagePreset = document.getElementById("adminCarImagePreset");
  const adminCarImage = document.getElementById("adminCarImage");
  const adminCarImagePreview = document.getElementById("adminCarImagePreview");

  // Confirm modal refs
  const confirmModal = document.getElementById("confirmModal");
  const confirmModalEyebrow = document.getElementById("confirmModalEyebrow");
  const confirmModalTitle = document.getElementById("confirmModalTitle");
  const confirmModalText = document.getElementById("confirmModalText");
  const confirmModalOkBtn = document.getElementById("confirmModalOkBtn");

  // Customer history modal refs
  const customerHistoryModal = document.getElementById("customerHistoryModal");
  const customerHistoryTitle = document.getElementById("customerHistoryTitle");
  const customerHistoryBody = document.getElementById("customerHistoryBody");

  // Initialize event wiring
  initNavigation();
  initModals();
  initCarControls();
  initBookingControls();
  initCustomerControls();
  initScheduleControls();

  const initialHash = window.location.hash.replace("#", "");
  if (VIEW_META[initialHash]) {
    switchView(initialHash, false);
  }

  loadAllData();

  /* ------------------------------------------------------------------------
     1. Navigation & Responsive Drawer
     ------------------------------------------------------------------------ */
  function initNavigation() {
    document.querySelectorAll(".nav-item[data-view]").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchView(btn.dataset.view);
        closeSidebar();
      });
    });

    document.querySelectorAll("[data-nav-shortcut]").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.navShortcut));
    });

    sidebarToggleBtn?.addEventListener("click", openSidebar);
    sidebarCloseBtn?.addEventListener("click", closeSidebar);
    sidebarBackdrop?.addEventListener("click", closeSidebar);

    refreshAllBtn?.addEventListener("click", () => loadAllData(true));
    document.getElementById("globalRetryBtn")?.addEventListener("click", () => {
      hideBanner(globalErrorBanner);
      loadAllData(true);
    });

    document.getElementById("topbarAddCarBtn")?.addEventListener("click", () => openCarModal(null));
    document.getElementById("addCarSectionBtn")?.addEventListener("click", () => openCarModal(null));

    window.addEventListener("hashchange", () => {
      const hashView = window.location.hash.replace("#", "");
      if (VIEW_META[hashView] && hashView !== state.activeView) {
        switchView(hashView, false);
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      if (confirmModal && !confirmModal.hidden) closeConfirmModal();
      else if (carModal && !carModal.hidden) closeCarModal();
      else if (customerHistoryModal && !customerHistoryModal.hidden) closeCustomerHistoryModal();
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
      if (isActive) item.setAttribute("aria-current", "page");
      else item.removeAttribute("aria-current");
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
     2. Parallel Data Loading
     ------------------------------------------------------------------------ */
  async function loadAllData(isManualRefresh = false) {
    hideBanner(globalErrorBanner);
    if (refreshAllBtn) refreshAllBtn.disabled = true;

    const [carsRes, bookingsRes, customersRes] = await Promise.allSettled([
      api.getCars(),
      api.getBookings(),
      api.getCustomers(),
    ]);

    const errors = [];

    if (carsRes.status === "fulfilled") {
      state.cars = carsRes.value || [];
      populateCarFilters();
      renderAdminCarsTable();
      renderDealerships();
      populateScheduleFilters();
    } else {
      const msg = carsRes.reason?.message || "Failed to load vehicles.";
      errors.push(msg);
      renderSectionError("adminCarsContainer", "Unable to Load Vehicles", msg);
      renderSectionError("adminDealershipsContainer", "Unable to Load Dealerships", msg);
    }

    if (bookingsRes.status === "fulfilled" && bookingsRes.value) {
      state.bookings = bookingsRes.value.bookings || [];
      state.summary = bookingsRes.value.summary || computeSummary(state.bookings);
      renderRecentBookings();
      renderBookingStats();
      renderBookingsTable();
      renderDealerships();
      populateScheduleFilters();
      renderScheduleMatrix();
    } else {
      const msg = bookingsRes.reason?.message || "Failed to load bookings.";
      errors.push(msg);
      renderSectionError("overviewRecentBookings", "Unable to Load Bookings", msg);
      renderSectionError("bookingStatsContainer", "Unavailable", msg);
      renderSectionError("adminBookingsContainer", "Unable to Load Bookings", msg);
      renderSectionError("adminScheduleContainer", "Unable to Load Schedules", msg);
    }

    if (customersRes.status === "fulfilled") {
      state.customers = customersRes.value || [];
      renderCustomersTable();
    } else {
      const msg = customersRes.reason?.message || "Failed to load customers.";
      errors.push(msg);
      renderSectionError("adminCustomersContainer", "Unable to Load Customers", msg);
    }

    renderOverviewKPIs();

    if (errors.length > 0) {
      showGlobalError("Unable to Reach All Services", errors[0]);
    } else if (isManualRefresh) {
      showToast("Admin data refreshed.", "success");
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

  function getDealershipNames() {
    const set = new Set();
    state.cars.forEach((car) => {
      if (car.location && car.location.trim()) set.add(car.location.trim());
    });
    state.bookings.forEach((b) => {
      if (b.dealership && b.dealership.trim()) set.add(b.dealership.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }

  function isCarAvailable(car) {
    return car?.available !== false;
  }

  /* ------------------------------------------------------------------------
     3. Overview KPIs, Recent Bookings & Booking Statistics
     ------------------------------------------------------------------------ */
  function renderOverviewKPIs() {
    const totalVehicles = state.cars.length;
    const availableCount = state.cars.filter(isCarAvailable).length;
    const portfolioVal = state.cars.reduce((sum, car) => sum + (Number(car.price) || 0), 0);
    const dealershipsCount = getDealershipNames().length;

    setText("kpiTotalVehicles", totalVehicles);
    setText("kpiAvailableHint", `${availableCount} available · ${totalVehicles - availableCount} unavailable`);
    setText("kpiTotalBookings", state.summary.total);
    setText("kpiPendingBookings", state.summary.pending);
    setText("kpiApprovedBookings", state.summary.approved);
    setText("kpiTotalCustomers", state.customers.length);
    setText("heroPortfolioValue", api.formatCompactValue(portfolioVal));
    setText("heroDealershipCount", `${dealershipsCount} ${dealershipsCount === 1 ? "Dealership" : "Dealerships"}`);

    const pendingBadge = document.getElementById("sidebarPendingBadge");
    if (pendingBadge) {
      pendingBadge.textContent = String(state.summary.pending || 0);
      pendingBadge.hidden = !state.summary.pending;
    }
  }

  function renderBookingStats() {
    const container = document.getElementById("bookingStatsContainer");
    if (!container) return;

    const total = state.summary.total || 0;
    const items = [
      { key: "pending", label: "Pending Requests", count: state.summary.pending || 0 },
      { key: "approved", label: "Approved Drives", count: state.summary.approved || 0 },
      { key: "completed", label: "Completed Test Drives", count: state.summary.completed || 0 },
      { key: "cancelled", label: "Rejected / Cancelled", count: state.summary.cancelled || 0 },
    ];

    container.innerHTML =
      items
        .map((item) => {
          const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
          return `
            <div class="stat-bar">
              <div class="stat-bar__header">
                <span class="stat-bar__label">${api.escapeHtml(item.label)}</span>
                <span class="stat-bar__value">${item.count} (${pct}%)</span>
              </div>
              <div class="stat-bar__track">
                <div class="stat-bar__fill stat-bar__fill--${item.key}" style="width: ${pct}%;"></div>
              </div>
            </div>
          `;
        })
        .join("") +
      `
        <div class="stats-total-box">
          <span>Total Bookings on Record</span>
          <strong>${total}</strong>
        </div>
      `;
  }

  function renderRecentBookings() {
    const container = document.getElementById("overviewRecentBookings");
    if (!container) return;

    const recent = state.bookings.slice(0, 5);
    if (recent.length === 0) {
      container.innerHTML = `
        <div class="state-box">
          <h4 class="state-box__title">No Bookings Yet</h4>
          <p class="state-box__text">Customer test-drive requests will appear here automatically.</p>
        </div>
      `;
      return;
    }

    const esc = api.escapeHtml;
    const rows = recent
      .map((booking) => {
        const car = booking.car || {};
        return `
          <tr>
            <td>
              <div class="table-vehicle__name">${esc(booking.customerName || "Customer")}</div>
              <div class="table-subtext">${esc(car.brand || "")} ${esc(car.model || "Vehicle")}</div>
            </td>
            <td>
              <div>${esc(formatDate(booking.date))}</div>
              <div class="table-subtext">${esc(booking.time)}</div>
            </td>
            <td>${renderStatusBadge(booking.status)}</td>
            <td>${renderBookingActionButtons(booking, true)}</td>
          </tr>
        `;
      })
      .join("");

    container.innerHTML = `
      <div class="table-wrap">
        <table class="data-table data-table--compact">
          <thead>
            <tr>
              <th>Client &amp; Vehicle</th>
              <th>Schedule</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;

    bindBookingActionButtons(container);
  }

  /* ------------------------------------------------------------------------
     4. Manage Cars (Full CRUD + Availability Toggle via /api/cars)
     ------------------------------------------------------------------------ */
  function initCarControls() {
    const form = document.getElementById("adminCarsFilterForm");
    if (!form) return;

    document.getElementById("carSearchInput")?.addEventListener("input", renderAdminCarsTable);
    document.getElementById("carBrandFilter")?.addEventListener("change", renderAdminCarsTable);
    document.getElementById("carAvailabilityFilter")?.addEventListener("change", renderAdminCarsTable);
    document.getElementById("carSortSelect")?.addEventListener("change", renderAdminCarsTable);

    form.addEventListener("reset", () => {
      window.setTimeout(() => {
        renderAdminCarsTable();
      }, 0);
    });

    // Image preset & live preview
    adminCarImagePreset?.addEventListener("change", () => {
      if (adminCarImagePreset.value && adminCarImage) {
        adminCarImage.value = adminCarImagePreset.value;
        updateCarImagePreview(adminCarImagePreset.value);
      }
    });

    adminCarImage?.addEventListener("input", () => {
      updateCarImagePreview(adminCarImage.value.trim());
    });

    adminCarForm?.addEventListener("submit", handleSaveCar);
  }

  function populateCarFilters() {
    const brandSelect = document.getElementById("carBrandFilter");
    if (!brandSelect) return;

    const current = brandSelect.value || "all";
    const brands = Array.from(new Set(state.cars.map((car) => car.brand))).sort((a, b) =>
      a.localeCompare(b)
    );

    brandSelect.innerHTML = `<option value="all">All Brands</option>`;
    brands.forEach((brand) => {
      const opt = document.createElement("option");
      opt.value = brand;
      opt.textContent = brand;
      brandSelect.appendChild(opt);
    });

    if (brands.includes(current)) brandSelect.value = current;
  }

  function getFilteredCars() {
    const search = (document.getElementById("carSearchInput")?.value || "").trim().toLowerCase();
    const brand = document.getElementById("carBrandFilter")?.value || "all";
    const avail = document.getElementById("carAvailabilityFilter")?.value || "all";
    const sort = document.getElementById("carSortSelect")?.value || "featured";

    const list = state.cars.filter((car) => {
      if (brand !== "all" && car.brand !== brand) return false;
      if (avail === "true" && !isCarAvailable(car)) return false;
      if (avail === "false" && isCarAvailable(car)) return false;
      if (search) {
        const hay = `${car.brand} ${car.model} ${car.year} ${car.location || ""}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    if (sort === "price-desc") list.sort((a, b) => Number(b.price) - Number(a.price));
    else if (sort === "price-asc") list.sort((a, b) => Number(a.price) - Number(b.price));
    else if (sort === "newest") list.sort((a, b) => Number(b.year) - Number(a.year));
    else list.sort((a, b) => Number(b.featured) - Number(a.featured));

    return list;
  }

  function renderAdminCarsTable() {
    const container = document.getElementById("adminCarsContainer");
    const cars = getFilteredCars();
    setText("carsTableCount", cars.length);
    if (!container) return;

    if (cars.length === 0) {
      container.innerHTML = `
        <div class="state-box">
          <h3 class="state-box__title">No Vehicles Match</h3>
          <p class="state-box__text">Try clearing your filters or add a new vehicle to the inventory.</p>
          <button type="button" class="btn btn--gold btn--sm" id="emptyAddCarBtn">+ Add New Vehicle</button>
        </div>
      `;
      document.getElementById("emptyAddCarBtn")?.addEventListener("click", () => openCarModal(null));
      return;
    }

    const esc = api.escapeHtml;
    const rows = cars
      .map((car) => {
        const available = isCarAvailable(car);
        return `
          <tr>
            <td>
              <div class="table-vehicle">
                <img
                  src="${esc(car.image || "images/hero-car.jpg")}"
                  alt="${esc(car.brand)} ${esc(car.model)}"
                  class="table-vehicle__img"
                />
                <div>
                  <div class="table-vehicle__brand">${esc(car.brand)} ${car.featured ? "· Featured" : ""}</div>
                  <a href="car-details.html?id=${encodeURIComponent(car.id)}" class="table-vehicle__name">${esc(car.model)}</a>
                  <div class="table-subtext">${esc(car.year)} · ${esc(car.mileage || "Delivery mi")}</div>
                </div>
              </div>
            </td>
            <td>
              <div>${esc(car.location || "Karachi Motors")}</div>
              <div class="table-subtext">${esc(car.badge || "Available")}</div>
            </td>
            <td class="price-cell">${api.formatPrice(car.price)}</td>
            <td>
              <span class="avail-badge avail-badge--${available}">
                ${available ? "Available" : "Unavailable"}
              </span>
            </td>
            <td>
              <div class="row-actions">
                <button
                  type="button"
                  class="btn btn--outline-navy btn--sm"
                  data-toggle-avail-id="${esc(car.id)}"
                  title="Toggle availability"
                >
                  ${available ? "Set Unavailable" : "Set Available"}
                </button>
                <button
                  type="button"
                  class="btn btn--outline-navy btn--sm"
                  data-edit-car-id="${esc(car.id)}"
                >
                  Edit
                </button>
                <button
                  type="button"
                  class="btn btn--danger-outline btn--sm"
                  data-delete-car-id="${esc(car.id)}"
                >
                  Delete
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");

    container.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Vehicle</th>
              <th>Dealership</th>
              <th>Price</th>
              <th>Availability</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;

    container.querySelectorAll("[data-edit-car-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const car = state.cars.find((c) => String(c.id) === String(btn.dataset.editCarId));
        if (car) openCarModal(car);
      });
    });

    container.querySelectorAll("[data-toggle-avail-id]").forEach((btn) => {
      btn.addEventListener("click", () => handleToggleAvailability(btn.dataset.toggleAvailId, btn));
    });

    container.querySelectorAll("[data-delete-car-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const car = state.cars.find((c) => String(c.id) === String(btn.dataset.deleteCarId));
        if (!car) return;
        openConfirmModal({
          eyebrow: "Delete Vehicle",
          title: "Remove from Inventory?",
          text: `Are you sure you want to permanently delete "${car.brand} ${car.model}" from MongoDB? This cannot be undone.`,
          okLabel: "Delete Vehicle",
          okClass: "btn--danger",
          onConfirm: () => handleDeleteCar(car.id),
        });
      });
    });
  }

  function openCarModal(car) {
    if (!carModal || !adminCarForm) return;
    clearFormErrors(adminCarForm);
    hideBanner(carModalAlert);
    adminCarForm.reset();

    if (car) {
      carModalTitle.textContent = "Edit Vehicle";
      carModalSaveBtn.textContent = "Update Vehicle";
      document.getElementById("adminCarId").value = car.id;
      document.getElementById("adminCarBrand").value = car.brand || "";
      document.getElementById("adminCarModel").value = car.model || "";
      document.getElementById("adminCarYear").value = car.year || "";
      document.getElementById("adminCarPrice").value = car.price || "";
      document.getElementById("adminCarMileage").value = car.mileage || "";
      document.getElementById("adminCarTransmission").value = car.transmission || "";
      document.getElementById("adminCarEngine").value = car.engine || "";
      document.getElementById("adminCarPower").value = car.power || "";
      document.getElementById("adminCarLocation").value = car.location || "";
      document.getElementById("adminCarBadge").value = car.badge || "";
      document.getElementById("adminCarImage").value = car.image || "images/hero-car.jpg";
      document.getElementById("adminCarDescription").value = car.description || "";
      document.getElementById("adminCarAvailable").checked = isCarAvailable(car);
      document.getElementById("adminCarFeatured").checked = Boolean(car.featured);
      if (adminCarImagePreset) {
        adminCarImagePreset.value = Array.from(adminCarImagePreset.options).some(
          (o) => o.value === car.image
        )
          ? car.image
          : "";
      }
      updateCarImagePreview(car.image || "images/hero-car.jpg");
    } else {
      carModalTitle.textContent = "Add New Vehicle";
      carModalSaveBtn.textContent = "Save Vehicle";
      document.getElementById("adminCarId").value = "";
      document.getElementById("adminCarYear").value = new Date().getFullYear();
      document.getElementById("adminCarLocation").value = "Karachi Motors";
      document.getElementById("adminCarBadge").value = "Available";
      document.getElementById("adminCarImage").value = "images/hero-car.jpg";
      document.getElementById("adminCarAvailable").checked = true;
      document.getElementById("adminCarFeatured").checked = false;
      updateCarImagePreview("images/hero-car.jpg");
    }

    carModal.hidden = false;
    document.getElementById("adminCarBrand")?.focus();
  }

  function closeCarModal() {
    if (carModal) carModal.hidden = true;
  }

  function updateCarImagePreview(src) {
    if (!adminCarImagePreview) return;
    adminCarImagePreview.src = src || "images/hero-car.jpg";
  }

  async function handleSaveCar(event) {
    event.preventDefault();
    clearFormErrors(adminCarForm);
    hideBanner(carModalAlert);

    const id = document.getElementById("adminCarId").value.trim();
    const payload = {
      brand: document.getElementById("adminCarBrand").value.trim(),
      model: document.getElementById("adminCarModel").value.trim(),
      year: Number(document.getElementById("adminCarYear").value),
      price: Number(document.getElementById("adminCarPrice").value),
      mileage: document.getElementById("adminCarMileage").value.trim() || "Delivery mi",
      transmission: document.getElementById("adminCarTransmission").value.trim() || "Automatic",
      engine: document.getElementById("adminCarEngine").value.trim() || "Standard Powertrain",
      power: document.getElementById("adminCarPower").value.trim() || "Upon Request",
      location:
        document.getElementById("adminCarLocation").value.trim() ||
        "Karachi Motors",
      badge: document.getElementById("adminCarBadge").value.trim(),
      image: document.getElementById("adminCarImage").value.trim() || "images/hero-car.jpg",
      description: document.getElementById("adminCarDescription").value.trim(),
      available: document.getElementById("adminCarAvailable").checked,
      featured: document.getElementById("adminCarFeatured").checked,
    };

    let valid = true;
    if (payload.brand.length < 2) {
      setFieldError(document.getElementById("adminCarBrand"), "Brand is required.");
      valid = false;
    }
    if (payload.model.length < 2) {
      setFieldError(document.getElementById("adminCarModel"), "Model name is required.");
      valid = false;
    }
    if (!payload.year || payload.year < 1950 || payload.year > 2030) {
      setFieldError(document.getElementById("adminCarYear"), "Enter a year between 1950 and 2030.");
      valid = false;
    }
    if (!payload.price || payload.price <= 0) {
      setFieldError(document.getElementById("adminCarPrice"), "Enter a positive price.");
      valid = false;
    }
    if (!valid) return;

    carModalSaveBtn.disabled = true;
    carModalSaveBtn.textContent = id ? "Updating..." : "Saving...";

    try {
      if (id) {
        const updated = await api.updateCar(id, payload);
        state.cars = state.cars.map((car) => (String(car.id) === String(id) ? updated : car));
        showToast(`Updated ${updated.brand} ${updated.model}.`, "success");
      } else {
        const created = await api.createCar(payload);
        state.cars.unshift(created);
        showToast(`Added ${created.brand} ${created.model} to inventory.`, "success");
      }

      populateCarFilters();
      renderAdminCarsTable();
      renderDealerships();
      renderOverviewKPIs();
      populateScheduleFilters();
      closeCarModal();
    } catch (error) {
      showBanner(carModalAlert, error.message, "error");
    } finally {
      carModalSaveBtn.disabled = false;
      carModalSaveBtn.textContent = id ? "Update Vehicle" : "Save Vehicle";
    }
  }

  async function handleToggleAvailability(carId, btn) {
    const car = state.cars.find((c) => String(c.id) === String(carId));
    if (!car) return;

    const nextAvailable = !isCarAvailable(car);
    btn.disabled = true;

    try {
      const updated = await api.updateCar(carId, { available: nextAvailable });
      state.cars = state.cars.map((c) => (String(c.id) === String(carId) ? updated : c));
      renderAdminCarsTable();
      renderDealerships();
      renderOverviewKPIs();
      showToast(
        `${updated.brand} ${updated.model} marked ${nextAvailable ? "Available" : "Unavailable"}.`,
        "success"
      );
    } catch (error) {
      showToast(error.message, "error");
      btn.disabled = false;
    }
  }

  async function handleDeleteCar(carId) {
    await api.deleteCar(carId);
    state.cars = state.cars.filter((c) => String(c.id) !== String(carId));
    populateCarFilters();
    renderAdminCarsTable();
    renderDealerships();
    renderOverviewKPIs();
    showToast("Vehicle removed from inventory.", "success");
  }

  /* ------------------------------------------------------------------------
     5. Manage Bookings (Approve / Reject / Cancel / Complete + Conflict Guard)
     ------------------------------------------------------------------------ */
  function initBookingControls() {
    document.querySelectorAll("[data-booking-status]").forEach((tab) => {
      tab.addEventListener("click", () => {
        state.bookingStatusFilter = tab.dataset.bookingStatus;
        document.querySelectorAll("[data-booking-status]").forEach((item) => {
          const active = item === tab;
          item.classList.toggle("is-active", active);
          item.setAttribute("aria-selected", String(active));
        });
        renderBookingsTable();
      });
    });

    document.getElementById("bookingSearchInput")?.addEventListener("input", renderBookingsTable);
    document.getElementById("bookingSortSelect")?.addEventListener("change", renderBookingsTable);
  }

  function getFilteredBookings() {
    const search = (document.getElementById("bookingSearchInput")?.value || "").trim().toLowerCase();
    const sort = document.getElementById("bookingSortSelect")?.value || "newest";

    const list = state.bookings.filter((b) => {
      if (state.bookingStatusFilter !== "all" && b.status !== state.bookingStatusFilter) {
        return false;
      }
      if (search) {
        const carName = `${b.car?.brand || ""} ${b.car?.model || ""}`;
        const hay = `${b.customerName} ${b.customerEmail} ${b.dealership} ${carName} ${b.date}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    if (sort === "date-asc") list.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
    else if (sort === "date-desc") list.sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));

    return list;
  }

  function renderBookingsTable() {
    const container = document.getElementById("adminBookingsContainer");
    const bookings = getFilteredBookings();
    setText("bookingsTableCount", bookings.length);
    if (!container) return;

    if (bookings.length === 0) {
      container.innerHTML = `
        <div class="state-box">
          <h3 class="state-box__title">No Bookings Found</h3>
          <p class="state-box__text">No test-drive bookings match your selected status or search term.</p>
        </div>
      `;
      return;
    }

    const esc = api.escapeHtml;
    const rows = bookings
      .map((booking) => {
        const hasCar = Boolean(booking.car && typeof booking.car === "object");
        const car = hasCar ? booking.car : {};
        const dealershipName = booking.dealership || car.location || "—";
        const notesMarkup = booking.notes
          ? `<div class="booking-note" title="${esc(booking.notes)}"><span class="booking-note__label">Note:</span> ${esc(truncate(booking.notes, 48))}</div>`
          : "";

        return `
          <tr>
            <td class="col-customer">
              <div class="table-primary-text">${esc(booking.customerName || "Customer")}</div>
              <div class="table-subtext table-ellipsis" title="${esc(booking.customerEmail || "")}">${esc(booking.customerEmail || "—")}</div>
              ${booking.customerPhone ? `<div class="table-subtext">${esc(booking.customerPhone)}</div>` : ""}
            </td>
            <td class="col-vehicle">
              <div class="table-vehicle">
                ${
                  hasCar
                    ? `<img
                        src="${esc(car.image || "images/hero-car.jpg")}"
                        alt="${esc(car.brand || "")} ${esc(car.model || "Vehicle")}"
                        class="table-vehicle__img"
                      />`
                    : `<div class="table-vehicle__placeholder" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
                          <path d="M5 17H3v-5l2-5h14l2 5v5h-2" />
                          <circle cx="7.5" cy="17" r="2.2" />
                          <circle cx="16.5" cy="17" r="2.2" />
                        </svg>
                      </div>`
                }
                <div class="table-vehicle__info">
                  <div class="table-vehicle__brand">${esc(hasCar ? car.brand || "Luxury Car Motors Booking System" : "Deleted Listing")}</div>
                  <div class="table-vehicle__name">${esc(hasCar ? car.model || "Vehicle" : "Removed Vehicle")}</div>
                </div>
              </div>
            </td>
            <td class="col-dealership">
              <div class="dealership-cell">
                <svg class="dealership-cell__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                  <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
                  <circle cx="12" cy="10" r="2.5" />
                </svg>
                <span class="dealership-cell__name">${esc(dealershipName)}</span>
              </div>
              ${notesMarkup}
            </td>
            <td class="col-schedule">
              <div class="table-date">${esc(formatDate(booking.date))}</div>
              <div class="table-subtext table-time">${esc(booking.time)}</div>
            </td>
            <td class="col-status">${renderStatusBadge(booking.status)}</td>
            <td class="col-actions">${renderBookingActionButtons(booking, false)}</td>
          </tr>
        `;
      })
      .join("");

    container.innerHTML = `
      <div class="table-wrap">
        <table class="data-table bookings-table">
          <thead>
            <tr>
              <th class="col-customer">Customer</th>
              <th class="col-vehicle">Vehicle</th>
              <th class="col-dealership">Dealership</th>
              <th class="col-schedule">Date &amp; Time</th>
              <th class="col-status">Status</th>
              <th class="col-actions">Actions</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;

    bindBookingActionButtons(container);
  }

  function renderBookingActionButtons(booking, compact) {
    const id = api.escapeHtml(booking.id);
    if (booking.status === "Pending") {
      return `
        <div class="row-actions">
          <button type="button" class="btn btn--approve btn--sm" data-booking-action="Approved" data-booking-id="${id}">
            Approve
          </button>
          <button type="button" class="btn btn--danger-outline btn--sm" data-booking-action="Cancelled" data-action-label="Reject" data-booking-id="${id}">
            Reject
          </button>
        </div>
      `;
    }
    if (booking.status === "Approved") {
      return `
        <div class="row-actions">
          <button type="button" class="btn btn--complete btn--sm" data-booking-action="Completed" data-booking-id="${id}">
            ${compact ? "Complete" : "Mark Completed"}
          </button>
          <button type="button" class="btn btn--danger-outline btn--sm" data-booking-action="Cancelled" data-action-label="Cancel" data-booking-id="${id}">
            Cancel
          </button>
        </div>
      `;
    }
    return `<span class="table-subtext">Closed</span>`;
  }

  function bindBookingActionButtons(scope) {
    scope.querySelectorAll("[data-booking-action]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const bookingId = btn.dataset.bookingId;
        const targetStatus = btn.dataset.bookingAction;
        const label = btn.dataset.actionLabel || (targetStatus === "Approved" ? "Approve" : targetStatus === "Completed" ? "Mark Completed" : "Cancel");
        const booking = state.bookings.find((b) => String(b.id) === String(bookingId));
        if (!booking) return;

        const carLabel = `${booking.car?.brand || ""} ${booking.car?.model || "this vehicle"}`.trim();
        const isDanger = targetStatus === "Cancelled";

        openConfirmModal({
          eyebrow: "Booking Workflow",
          title: `${label} Booking?`,
          text:
            targetStatus === "Cancelled"
              ? `${label} the booking for ${booking.customerName} (${carLabel} on ${formatDate(booking.date)} at ${booking.time})? It will be saved with status "Cancelled".`
              : `Update ${booking.customerName}'s booking for ${carLabel} (${formatDate(booking.date)} at ${booking.time}) to "${targetStatus}"?`,
          okLabel: label,
          okClass: isDanger ? "btn--danger" : "btn--navy",
          onConfirm: () => handleUpdateBookingStatus(bookingId, targetStatus),
        });
      });
    });
  }

  async function handleUpdateBookingStatus(bookingId, status) {
    const result = await api.updateBookingStatus(bookingId, status);
    state.bookings = state.bookings.map((item) =>
      String(item.id) === String(bookingId) ? result.booking : item
    );
    state.summary = result.summary || computeSummary(state.bookings);

    // Refresh customer read-only aggregates so booking status pills stay accurate
    try {
      state.customers = await api.getCustomers();
      renderCustomersTable();
    } catch (_ignored) {}

    renderOverviewKPIs();
    renderBookingStats();
    renderRecentBookings();
    renderBookingsTable();
    renderDealerships();
    renderScheduleMatrix();

    showToast(`Booking marked as ${status}.`, "success");
  }

  /* ------------------------------------------------------------------------
     6. Manage Customers (Read-Only Deduplicated View)
     ------------------------------------------------------------------------ */
  function initCustomerControls() {
    document.getElementById("customerSearchInput")?.addEventListener("input", renderCustomersTable);
    document.getElementById("customerSortSelect")?.addEventListener("change", renderCustomersTable);
  }

  function renderCustomersTable() {
    const container = document.getElementById("adminCustomersContainer");
    const search = (document.getElementById("customerSearchInput")?.value || "").trim().toLowerCase();
    const sort = document.getElementById("customerSortSelect")?.value || "bookings-desc";

    const list = state.customers
      .filter((c) => {
        if (!search) return true;
        const hay = `${c.fullName} ${c.email} ${c.phone} ${c.preferredDealership}`.toLowerCase();
        return hay.includes(search);
      })
      .sort((a, b) =>
        sort === "name-asc"
          ? a.fullName.localeCompare(b.fullName)
          : b.bookingCount - a.bookingCount || a.fullName.localeCompare(b.fullName)
      );

    setText("customersTableCount", list.length);
    if (!container) return;

    if (list.length === 0) {
      container.innerHTML = `
        <div class="state-box">
          <h3 class="state-box__title">No Customers Found</h3>
          <p class="state-box__text">No client records match your current search.</p>
        </div>
      `;
      return;
    }

    const esc = api.escapeHtml;
    const rows = list
      .map(
        (customer) => `
        <tr>
          <td>
            <div class="customer-cell">
              <div class="avatar avatar--sm">${esc(getInitials(customer.fullName))}</div>
              <div>
                <div class="table-vehicle__name">${esc(customer.fullName)}</div>
                <div class="table-subtext">${esc(customer.membershipTier || "Customer")}</div>
              </div>
            </div>
          </td>
          <td>
            <div>${esc(customer.email)}</div>
            <div class="table-subtext">${esc(customer.phone || "No phone provided")}</div>
          </td>
          <td>
            <div>${esc(customer.preferredDealership || "—")}</div>
            <div class="table-subtext">Since ${esc(customer.memberSince || "—")}</div>
          </td>
          <td>
            <div class="mini-stats-pills">
              <span class="mini-pill">${customer.bookingCount} total</span>
              ${customer.pendingCount ? `<span class="mini-pill mini-pill--pending">${customer.pendingCount} pending</span>` : ""}
              ${customer.approvedCount ? `<span class="mini-pill mini-pill--approved">${customer.approvedCount} approved</span>` : ""}
              ${customer.completedCount ? `<span class="mini-pill mini-pill--completed">${customer.completedCount} done</span>` : ""}
            </div>
          </td>
          <td>
            <button
              type="button"
              class="btn btn--outline-navy btn--sm"
              data-view-customer-email="${esc(customer.email)}"
            >
              View History
            </button>
          </td>
        </tr>
      `
      )
      .join("");

    container.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Customer</th>
              <th>Contact</th>
              <th>Preferred Dealership</th>
              <th>Bookings</th>
              <th>History</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;

    container.querySelectorAll("[data-view-customer-email]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const customer = state.customers.find(
          (c) => c.email.toLowerCase() === btn.dataset.viewCustomerEmail.toLowerCase()
        );
        if (customer) openCustomerHistoryModal(customer);
      });
    });
  }

  function openCustomerHistoryModal(customer) {
    if (!customerHistoryModal || !customerHistoryBody) return;
    const esc = api.escapeHtml;
    setText("customerHistoryTitle", customer.fullName);

    const historyRows = (customer.bookings || [])
      .map((b) => {
        const carName = b.car ? `${b.car.brand} ${b.car.model}` : "Removed Vehicle";
        return `
          <tr>
            <td>
              <div class="table-vehicle__name">${esc(carName)}</div>
              <div class="table-subtext">${esc(b.dealership || "—")}</div>
            </td>
            <td>
              <div>${esc(formatDate(b.date))}</div>
              <div class="table-subtext">${esc(b.time)}</div>
            </td>
            <td>${renderStatusBadge(b.status)}</td>
          </tr>
        `;
      })
      .join("");

    customerHistoryBody.innerHTML = `
      <dl class="customer-dossier-meta">
        <div><dt>Email</dt><dd>${esc(customer.email)}</dd></div>
        <div><dt>Phone</dt><dd>${esc(customer.phone || "Not provided")}</dd></div>
        <div><dt>Preferred Dealership</dt><dd>${esc(customer.preferredDealership || "—")}</dd></div>
      </dl>
      ${
        historyRows
          ? `<div class="table-wrap">
              <table class="data-table data-table--compact">
                <thead>
                  <tr><th>Vehicle &amp; Dealership</th><th>Date &amp; Time</th><th>Status</th></tr>
                </thead>
                <tbody>${historyRows}</tbody>
              </table>
            </div>`
          : `<div class="state-box"><p class="state-box__text">No bookings recorded for this customer.</p></div>`
      }
    `;

    customerHistoryModal.hidden = false;
  }

  function closeCustomerHistoryModal() {
    if (customerHistoryModal) customerHistoryModal.hidden = true;
  }

  /* ------------------------------------------------------------------------
     7. Manage Dealerships (Derived Dynamically from Car.location)
     ------------------------------------------------------------------------ */
  function renderDealerships() {
    const container = document.getElementById("adminDealershipsContainer");
    const names = getDealershipNames();
    setText("dealershipCountPill", names.length);
    if (!container) return;

    if (names.length === 0) {
      container.innerHTML = `
        <div class="surface-card state-box">
          <h3 class="state-box__title">No Dealerships Found</h3>
          <p class="state-box__text">Add cars with dealership locations to populate dealerships automatically.</p>
        </div>
      `;
      return;
    }

    const esc = api.escapeHtml;
    container.innerHTML = names
      .map((name) => {
        const cars = state.cars.filter(
          (c) => (c.location || "").trim().toLowerCase() === name.toLowerCase()
        );
        const available = cars.filter(isCarAvailable).length;
        const activeBookings = state.bookings.filter(
          (b) =>
            (b.dealership || "").trim().toLowerCase() === name.toLowerCase() &&
            (b.status === "Pending" || b.status === "Approved")
        ).length;
        const value = cars.reduce((sum, c) => sum + (Number(c.price) || 0), 0);

        const carTiles = cars.length
          ? cars
              .map(
                (car) => `
                <div class="dealership-car-tile">
                  <img
                    src="${esc(car.image || "images/hero-car.jpg")}"
                    alt="${esc(car.brand)} ${esc(car.model)}"
                    class="dealership-car-tile__img"
                  />
                  <div class="dealership-car-tile__info">
                    <div class="dealership-car-tile__brand">${esc(car.brand)}</div>
                    <div class="dealership-car-tile__model">${esc(car.model)}</div>
                    <div class="dealership-car-tile__meta">
                      <span>${api.formatPrice(car.price)}</span>
                      <span>·</span>
                      <span>${isCarAvailable(car) ? "Available" : "Unavailable"}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    class="btn btn--outline-navy btn--sm"
                    data-dealer-edit-car="${esc(car.id)}"
                  >
                    Edit
                  </button>
                </div>
              `
              )
              .join("")
          : `<p class="table-subtext">No cars currently assigned to this dealership.</p>`;

        return `
          <article class="dealership-card">
            <header class="dealership-card__header">
              <div>
                <p class="dealership-card__eyebrow">Luxury Car Motors Booking System Dealership</p>
                <h3 class="dealership-card__name">${esc(name)}</h3>
              </div>
              <div class="dealership-metrics">
                <div class="dealership-metric">
                  <div class="dealership-metric__val">${cars.length}</div>
                  <div class="dealership-metric__lbl">Vehicles (${available} avail)</div>
                </div>
                <div class="dealership-metric">
                  <div class="dealership-metric__val">${activeBookings}</div>
                  <div class="dealership-metric__lbl">Active Bookings</div>
                </div>
                <div class="dealership-metric">
                  <div class="dealership-metric__val">${api.formatCompactValue(value)}</div>
                  <div class="dealership-metric__lbl">Fleet Value</div>
                </div>
              </div>
            </header>
            <div class="dealership-vehicles-grid">${carTiles}</div>
          </article>
        `;
      })
      .join("");

    container.querySelectorAll("[data-dealer-edit-car]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const car = state.cars.find((c) => String(c.id) === String(btn.dataset.dealerEditCar));
        if (car) openCarModal(car);
      });
    });
  }

  /* ------------------------------------------------------------------------
     8. Manage Schedules (Occupied vs. Available Slots from Bookings)
     ------------------------------------------------------------------------ */
  function initScheduleControls() {
    const dateInput = document.getElementById("scheduleDateInput");
    if (dateInput) {
      dateInput.value = toISODate(new Date());
      dateInput.addEventListener("change", renderScheduleMatrix);
    }

    document.getElementById("scheduleDealershipFilter")?.addEventListener("change", renderScheduleMatrix);

    const quickSelect = document.getElementById("scheduleQuickDateSelect");
    quickSelect?.addEventListener("change", () => {
      if (quickSelect.value && dateInput) {
        dateInput.value = quickSelect.value;
        renderScheduleMatrix();
      }
    });
  }

  function populateScheduleFilters() {
    const dealershipSelect = document.getElementById("scheduleDealershipFilter");
    if (dealershipSelect) {
      const current = dealershipSelect.value || "all";
      const salons = getDealershipNames();
      dealershipSelect.innerHTML = `<option value="all">All Dealerships</option>`;
      salons.forEach((salon) => {
        const opt = document.createElement("option");
        opt.value = salon;
        opt.textContent = salon;
        dealershipSelect.appendChild(opt);
      });
      if (salons.includes(current)) dealershipSelect.value = current;
    }

    const quickSelect = document.getElementById("scheduleQuickDateSelect");
    const dateInput = document.getElementById("scheduleDateInput");
    if (quickSelect) {
      const activeDates = Array.from(
        new Set(
          state.bookings
            .filter((b) => b.status === "Pending" || b.status === "Approved")
            .map((b) => b.date)
        )
      ).sort();

      quickSelect.innerHTML = `<option value="">Choose a scheduled date...</option>`;
      activeDates.forEach((d) => {
        const count = state.bookings.filter(
          (b) => b.date === d && (b.status === "Pending" || b.status === "Approved")
        ).length;
        const opt = document.createElement("option");
        opt.value = d;
        opt.textContent = `${formatDate(d)} (${count} active)`;
        quickSelect.appendChild(opt);
      });

      // Default schedule view to the earliest upcoming booked date if today has none
      if (
        dateInput &&
        activeDates.length > 0 &&
        !state.bookings.some(
          (b) => b.date === dateInput.value && (b.status === "Pending" || b.status === "Approved")
        )
      ) {
        dateInput.value = activeDates[0];
        quickSelect.value = activeDates[0];
      }
    }
  }

  function renderScheduleMatrix() {
    const container = document.getElementById("adminScheduleContainer");
    const dateVal = document.getElementById("scheduleDateInput")?.value;
    const salonFilter = document.getElementById("scheduleDealershipFilter")?.value || "all";
    if (!container) return;

    if (!dateVal) {
      container.innerHTML = `<div class="surface-card state-box"><p class="state-box__text">Select a date to view time slots.</p></div>`;
      return;
    }

    const allSalons = getDealershipNames();
    const salons = salonFilter === "all" ? allSalons : allSalons.filter((s) => s === salonFilter);
    const esc = api.escapeHtml;

    if (salons.length === 0) {
      container.innerHTML = `<div class="surface-card state-box"><p class="state-box__text">No dealerships available.</p></div>`;
      return;
    }

    container.innerHTML = salons
      .map((salon) => {
        const dayBookings = state.bookings.filter(
          (b) =>
            b.date === dateVal &&
            (b.dealership || "").trim().toLowerCase() === salon.toLowerCase() &&
            (b.status === "Pending" || b.status === "Approved")
        );

        // Merge default time slots with any custom booked times already in MongoDB
        const customTimes = dayBookings
          .map((b) => b.time)
          .filter((t) => !DEFAULT_TIME_SLOTS.some((d) => d.toLowerCase() === t.toLowerCase()));
        const slotList = Array.from(new Set([...DEFAULT_TIME_SLOTS, ...customTimes]));

        const cards = slotList
          .map((slot) => {
            const booked = dayBookings.find(
              (b) => b.time.toLowerCase() === slot.toLowerCase()
            );
            if (!booked) {
              return `
                <div class="slot-card slot-card--available">
                  <div class="slot-card__top">
                    <span class="slot-card__time">${esc(slot)}</span>
                    <span class="avail-badge avail-badge--true">Available</span>
                  </div>
                  <div class="slot-card__meta">Open for test-drive reservation</div>
                </div>
              `;
            }

            const cls = booked.status === "Approved" ? "approved" : "pending";
            return `
              <div class="slot-card slot-card--${cls}">
                <div class="slot-card__top">
                  <span class="slot-card__time">${esc(slot)}</span>
                  ${renderStatusBadge(booked.status)}
                </div>
                <div class="slot-card__car">${esc(booked.car?.brand || "")} ${esc(booked.car?.model || "Vehicle")}</div>
                <div class="slot-card__meta">${esc(booked.customerName)} · Occupied</div>
                <div class="slot-card__actions">
                  ${renderBookingActionButtons(booked, true)}
                </div>
              </div>
            `;
          })
          .join("");

        return `
          <div class="surface-card schedule-salon-block">
            <div class="schedule-salon-header">
              <div>
                <h3 class="schedule-salon-title">${esc(salon)}</h3>
                <p class="card-header__sub">${formatDate(dateVal)} · ${dayBookings.length} occupied of ${slotList.length} slots</p>
              </div>
            </div>
            <div class="slots-grid">${cards}</div>
          </div>
        `;
      })
      .join("");

    bindBookingActionButtons(container);
  }

  /* ------------------------------------------------------------------------
     9. Shared Modals & Utility Helpers
     ------------------------------------------------------------------------ */
  function initModals() {
    document.getElementById("carModalCloseBtn")?.addEventListener("click", closeCarModal);
    document.getElementById("carModalCancelBtn")?.addEventListener("click", closeCarModal);
    carModal?.addEventListener("click", (e) => {
      if (e.target === carModal) closeCarModal();
    });

    document.getElementById("confirmModalCancelBtn")?.addEventListener("click", closeConfirmModal);
    confirmModal?.addEventListener("click", (e) => {
      if (e.target === confirmModal) closeConfirmModal();
    });
    confirmModalOkBtn?.addEventListener("click", async () => {
      const action = state.pendingConfirmAction;
      if (!action) return;
      confirmModalOkBtn.disabled = true;
      const originalText = confirmModalOkBtn.textContent;
      confirmModalOkBtn.textContent = "Processing...";
      try {
        await action();
        closeConfirmModal();
      } catch (error) {
        closeConfirmModal();
        showToast(error.message, "error");
      } finally {
        confirmModalOkBtn.disabled = false;
        confirmModalOkBtn.textContent = originalText;
      }
    });

    document
      .getElementById("customerHistoryCloseBtn")
      ?.addEventListener("click", closeCustomerHistoryModal);
    customerHistoryModal?.addEventListener("click", (e) => {
      if (e.target === customerHistoryModal) closeCustomerHistoryModal();
    });
  }

  function openConfirmModal({ eyebrow, title, text, okLabel, okClass, onConfirm }) {
    state.pendingConfirmAction = onConfirm;
    setText("confirmModalEyebrow", eyebrow || "Confirmation");
    setText("confirmModalTitle", title || "Confirm Action");
    setText("confirmModalText", text || "Are you sure?");
    if (confirmModalOkBtn) {
      confirmModalOkBtn.textContent = okLabel || "Confirm";
      confirmModalOkBtn.className = `btn ${okClass || "btn--navy"}`;
    }
    if (confirmModal) confirmModal.hidden = false;
    confirmModalOkBtn?.focus();
  }

  function closeConfirmModal() {
    state.pendingConfirmAction = null;
    if (confirmModal) confirmModal.hidden = true;
  }

  function renderStatusBadge(status) {
    const key = String(status || "Pending").toLowerCase();
    return `<span class="status-badge status-badge--${api.escapeHtml(key)}">${api.escapeHtml(
      status || "Pending"
    )}</span>`;
  }

  function renderSectionError(id, title, message) {
    const el = document.getElementById(id);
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
    }, 3800);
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
