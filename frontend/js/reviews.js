/* ==========================================================================
   LUXURY MOTORS — Customer Reviews & Ratings Controller (Vanilla JS)
   --------------------------------------------------------------------------
   Powers all public review experiences without modifying existing scripts:
   1. Full reviews catalog & submission form on reviews.html
   2. Embedded car-specific reviews on car-details.html (#carReviewsSection)
   3. Featured reviews showcase on index.html (#homeReviewsGrid)
   4. Subtle average star badges on car cards (index.html & cars.html)
   ========================================================================== */

(function () {
  const RATING_LABELS = {
    1: "Needs Work",
    2: "Fair",
    3: "Good",
    4: "Very Good",
    5: "Exceptional",
  };

  const VOTED_STORAGE_KEY = "lm_helpful_reviews";

  function getVotedSet() {
    try {
      const raw = localStorage.getItem(VOTED_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(parsed) ? parsed : []);
    } catch (_err) {
      return new Set();
    }
  }

  function saveVotedSet(set) {
    try {
      localStorage.setItem(VOTED_STORAGE_KEY, JSON.stringify(Array.from(set)));
    } catch (_err) {
      // Ignore storage quota issues
    }
  }

  function starSvg(filled) {
    if (filled) {
      return `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 22 12 18.56 5.82 22 7 14.14l-5-4.87 6.91-1.01L12 2z"/></svg>`;
    }
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 22 12 18.56 5.82 22 7 14.14l-5-4.87 6.91-1.01L12 2z"/></svg>`;
  }

  function renderStars(rating, sizeClass = "") {
    const rounded = Math.round(Number(rating) || 0);
    const stars = [1, 2, 3, 4, 5]
      .map(
        (n) =>
          `<span class="lm-star ${n <= rounded ? "lm-star--filled" : ""}">${starSvg(n <= rounded)}</span>`
      )
      .join("");
    return `<span class="lm-stars ${sizeClass}" aria-label="${Number(rating || 0).toFixed(1)} out of 5 stars">${stars}</span>`;
  }

  function getInitials(name) {
    const parts = String(name || "LM").trim().split(/\s+/);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return parts[0].slice(0, 2).toUpperCase();
  }

  function formatDate(dateString) {
    if (!dateString) return "";
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  function safeImageUrl(rawPath, fallback = "images/hero-car.jpg") {
    const val = String(rawPath || "").trim();
    if (/^(https?:\/\/|images\/)/i.test(val)) return val;
    return fallback;
  }

  function initStarPicker(container, hiddenInput, initial = 5) {
    if (!container || !hiddenInput) return { setValue() {} };
    let current = initial;

    container.innerHTML =
      [1, 2, 3, 4, 5]
        .map(
          (n) => `
        <button
          type="button"
          class="star-picker__btn"
          data-rating="${n}"
          role="radio"
          aria-checked="${n === current}"
          aria-label="${n} star${n > 1 ? "s" : ""} - ${RATING_LABELS[n]}"
        >
          ${starSvg(true)}
        </button>
      `
        )
        .join("") + `<span class="star-picker__label">${RATING_LABELS[current]}</span>`;

    const buttons = Array.from(container.querySelectorAll(".star-picker__btn"));
    const labelEl = container.querySelector(".star-picker__label");

    function paint(value, hovered = 0) {
      buttons.forEach((btn) => {
        const val = Number(btn.dataset.rating);
        btn.classList.toggle("is-active", val <= value);
        btn.classList.toggle("is-hovered", hovered > 0 && val <= hovered);
        btn.setAttribute("aria-checked", String(val === value));
      });
      if (labelEl) {
        const shown = hovered || value;
        labelEl.textContent = `${shown}/5 · ${RATING_LABELS[shown] || ""}`;
      }
    }

    buttons.forEach((btn) => {
      const val = Number(btn.dataset.rating);
      btn.addEventListener("mouseenter", () => paint(current, val));
      btn.addEventListener("focus", () => paint(current, val));
      btn.addEventListener("click", () => {
        current = val;
        hiddenInput.value = String(val);
        paint(current, 0);
      });
    });

    container.addEventListener("mouseleave", () => paint(current, 0));
    paint(current, 0);

    return {
      setValue(val) {
        current = Math.min(5, Math.max(1, Number(val) || 5));
        hiddenInput.value = String(current);
        paint(current, 0);
      },
    };
  }

  function buildRatingBarsMarkup(summary, activeRating = "all", interactive = true) {
    const total = summary?.totalReviews || 0;
    const breakdown = summary?.breakdown || { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };

    return [5, 4, 3, 2, 1]
      .map((stars) => {
        const count = Number(breakdown[stars] || 0);
        const pct = total > 0 ? Math.round((count / total) * 100) : 0;
        const isActive = String(activeRating) === String(stars);
        if (!interactive) {
          return `
            <div class="rating-bar-row" style="cursor: default;">
              <span class="rating-bar-row__label">${stars} Star</span>
              <div class="rating-bar-row__track">
                <div class="rating-bar-row__fill" style="width: ${pct}%;"></div>
              </div>
              <span class="rating-bar-row__count">${count}</span>
            </div>
          `;
        }
        return `
          <button
            type="button"
            class="rating-bar-row ${isActive ? "is-active" : ""}"
            data-filter-rating="${stars}"
            aria-label="Filter by ${stars} star reviews (${count})"
          >
            <span class="rating-bar-row__label">${stars} Star</span>
            <div class="rating-bar-row__track">
              <div class="rating-bar-row__fill" style="width: ${pct}%;"></div>
            </div>
            <span class="rating-bar-row__count">${count}</span>
          </button>
        `;
      })
      .join("");
  }

  function buildReviewCardMarkup(review, api) {
    const esc = api.escapeHtml;
    const car = review.car && typeof review.car === "object" ? review.car : null;
    const carLabel = car ? `${car.year ? `${car.year} ` : ""}${car.brand} ${car.model}` : "Luxury Motors Vehicle";
    const carHref = car?.id ? `car-details.html?id=${encodeURIComponent(car.id)}` : "cars.html";
    const imgSrc = safeImageUrl(review.displayImage || review.carImage || car?.image);
    const voted = getVotedSet().has(String(review.id));
    const dealership = review.dealership || car?.location || "Luxury Motors";

    return `
      <article class="review-card">
        <div class="review-card__media">
          <img
            src="${esc(imgSrc)}"
            alt="${esc(carLabel)} — reviewed by ${esc(review.customerName)}"
            class="review-card__img"
            loading="lazy"
            data-lightbox-src="${esc(imgSrc)}"
            data-lightbox-caption="${esc(`${carLabel} · Reviewed by ${review.customerName} (${review.rating}/5)`)}"
          />
          <a href="${carHref}" class="review-card__car-pill" title="View ${esc(carLabel)}">
            ${esc(carLabel)}
          </a>
          ${
            review.verifiedPurchase
              ? `<span class="review-card__verified-badge" title="Verified test drive or purchase">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                  Verified
                </span>`
              : ""
          }
        </div>

        <div class="review-card__body">
          <div class="review-card__rating-row">
            <div style="display: flex; align-items: center; gap: 0.45rem;">
              ${renderStars(review.rating)}
              <span class="review-card__score-text">${Number(review.rating).toFixed(1)}</span>
            </div>
            <span class="review-card__date">${esc(formatDate(review.createdAt))}</span>
          </div>

          <h3 class="review-card__title">${esc(review.title)}</h3>
          <p class="review-card__comment">${esc(review.comment)}</p>

          <div class="review-card__footer">
            <div class="review-card__author">
              <div class="review-card__avatar" aria-hidden="true">${esc(getInitials(review.customerName))}</div>
              <div style="min-width: 0;">
                <div class="review-card__author-name">${esc(review.customerName)}</div>
                <div class="review-card__author-loc">${esc(dealership)}</div>
              </div>
            </div>

            <button
              type="button"
              class="helpful-btn ${voted ? "is-voted" : ""}"
              data-helpful-id="${esc(review.id)}"
              ${voted ? "disabled" : ""}
              aria-label="Mark review by ${esc(review.customerName)} as helpful"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" />
              </svg>
              <span>Helpful</span>
              <span data-helpful-count>${Number(review.helpfulCount || 0)}</span>
            </button>
          </div>
        </div>
      </article>
    `;
  }

  function wireHelpfulButtons(container, api) {
    if (!container) return;
    container.querySelectorAll("[data-helpful-id]").forEach((btn) => {
      if (btn.dataset.bound === "true") return;
      btn.dataset.bound = "true";

      btn.addEventListener("click", async () => {
        const id = btn.dataset.helpfulId;
        const voted = getVotedSet();
        if (!id || voted.has(String(id))) return;

        btn.disabled = true;
        try {
          const updated = await api.markReviewHelpful(id);
          voted.add(String(id));
          saveVotedSet(voted);
          btn.classList.add("is-voted");
          const countEl = btn.querySelector("[data-helpful-count]");
          if (countEl && updated) {
            countEl.textContent = String(updated.helpfulCount ?? 0);
          }
        } catch (_err) {
          btn.disabled = false;
        }
      });
    });
  }

  function ensureLightbox() {
    let modal = document.getElementById("reviewLightbox");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "reviewLightbox";
      modal.className = "lm-lightbox";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-label", "Enlarged car review image");
      modal.hidden = true;
      modal.innerHTML = `
        <div class="lm-lightbox__inner">
          <button type="button" class="lm-lightbox__close" id="reviewLightboxClose" aria-label="Close image preview">&times;</button>
          <img id="reviewLightboxImg" src="images/hero-car.jpg" alt="" class="lm-lightbox__img" />
          <p id="reviewLightboxCaption" class="lm-lightbox__caption"></p>
        </div>
      `;
      document.body.appendChild(modal);
    }

    if (modal.dataset.bound !== "true") {
      modal.dataset.bound = "true";
      const closeBtn = modal.querySelector("#reviewLightboxClose");
      const close = () => {
        modal.hidden = true;
      };
      closeBtn?.addEventListener("click", close);
      modal.addEventListener("click", (e) => {
        if (e.target === modal) close();
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !modal.hidden) close();
      });
    }

    return modal;
  }

  function wireLightboxImages(container) {
    if (!container) return;
    container.querySelectorAll("[data-lightbox-src]").forEach((img) => {
      if (img.dataset.lbBound === "true") return;
      img.dataset.lbBound = "true";

      img.addEventListener("click", () => {
        const modal = ensureLightbox();
        const imgEl = modal.querySelector("#reviewLightboxImg");
        const capEl = modal.querySelector("#reviewLightboxCaption");
        if (imgEl) {
          imgEl.src = img.dataset.lightboxSrc;
          imgEl.alt = img.dataset.lightboxCaption || "Vehicle review photo";
        }
        if (capEl) {
          capEl.textContent = img.dataset.lightboxCaption || "";
        }
        modal.hidden = false;
      });
    });
  }

  function showAlert(el, message, type) {
    if (!el) return;
    if (type === "loading") {
      el.className = "alert alert--loading is-visible";
      el.innerHTML = `<span class="spinner spinner--sm" aria-hidden="true"></span><span>${message}</span>`;
      return;
    }
    el.className = `alert alert--${type} is-visible`;
    el.textContent = message;
  }

  /* ------------------------------------------------------------------------
     1. Full Reviews Page (reviews.html)
     ------------------------------------------------------------------------ */
  async function initReviewsPage(api) {
    const grid = document.getElementById("reviewsGrid");
    const filterForm = document.getElementById("reviewsFilterForm");
    if (!grid || !filterForm) return;

    const searchInput = document.getElementById("reviewSearchInput");
    const carFilter = document.getElementById("reviewCarFilter");
    const ratingFilter = document.getElementById("reviewRatingFilter");
    const sortSelect = document.getElementById("reviewSortSelect");
    const resultCount = document.getElementById("reviewsResultCount");

    const avgScoreEl = document.getElementById("summaryAvgScore");
    const avgStarsEl = document.getElementById("summaryAvgStars");
    const totalCountEl = document.getElementById("summaryTotalCount");
    const verifiedCountEl = document.getElementById("summaryVerifiedCount");
    const barsEl = document.getElementById("summaryRatingBars");

    // Form refs
    const reviewForm = document.getElementById("reviewForm");
    const reviewFormAlert = document.getElementById("reviewFormAlert");
    const reviewCarSelect = document.getElementById("reviewCarSelect");
    const reviewDealership = document.getElementById("reviewDealership");
    const reviewImagePreset = document.getElementById("reviewImagePreset");
    const reviewCarImageUrl = document.getElementById("reviewCarImageUrl");
    const reviewRatingValue = document.getElementById("reviewRatingValue");
    const reviewSubmitBtn = document.getElementById("reviewSubmitBtn");

    const previewImg = document.getElementById("reviewPreviewImg");
    const previewBrand = document.getElementById("reviewPreviewBrand");
    const previewModel = document.getElementById("reviewPreviewModel");
    const previewMeta = document.getElementById("reviewPreviewMeta");

    const picker = initStarPicker(
      document.getElementById("reviewStarPicker"),
      reviewRatingValue,
      5
    );

    let cars = [];
    let debounceTimer = null;
    let reqSeq = 0;

    function updatePreview() {
      const selectedCar = cars.find((c) => String(c.id) === String(reviewCarSelect?.value));
      const customUrl = (reviewCarImageUrl?.value || "").trim();
      const presetUrl = reviewImagePreset?.value || "";
      const nextImg = safeImageUrl(
        customUrl || presetUrl || selectedCar?.image,
        "images/hero-car.jpg"
      );

      if (previewImg) {
        previewImg.src = nextImg;
        previewImg.alt = selectedCar
          ? `${selectedCar.year} ${selectedCar.brand} ${selectedCar.model}`
          : "Selected vehicle preview";
      }

      if (selectedCar) {
        if (previewBrand) previewBrand.textContent = selectedCar.brand;
        if (previewModel) previewModel.textContent = `${selectedCar.year} ${selectedCar.model}`;
        if (previewMeta) {
          previewMeta.textContent = `${selectedCar.location || "Luxury Motors"} · ${api.formatPrice(selectedCar.price)}`;
        }
      } else {
        if (previewBrand) previewBrand.textContent = "Select a Vehicle";
        if (previewModel) previewModel.textContent = "Luxury Motors Collection";
        if (previewMeta) {
          previewMeta.textContent =
            "Choose a vehicle in the form to attach its showroom image automatically.";
        }
      }
    }

    async function loadCarsDropdown() {
      try {
        cars = await api.getCars();
        const opts = cars
          .map(
            (car) =>
              `<option value="${api.escapeHtml(car.id)}">${api.escapeHtml(car.year)} ${api.escapeHtml(car.brand)} ${api.escapeHtml(car.model)}</option>`
          )
          .join("");

        if (carFilter) {
          carFilter.innerHTML = `<option value="all">All Vehicles</option>${opts}`;
        }
        if (reviewCarSelect) {
          reviewCarSelect.innerHTML = `<option value="">Choose a vehicle...</option>${opts}`;
        }

        const params = new URLSearchParams(window.location.search);
        const presetCarId = params.get("carId");
        if (presetCarId && cars.some((c) => String(c.id) === String(presetCarId))) {
          if (carFilter) carFilter.value = presetCarId;
          if (reviewCarSelect) reviewCarSelect.value = presetCarId;
        }
        updatePreview();
      } catch (_err) {
        // Non-blocking fallback
      }
    }

    async function fetchReviews() {
      const seq = ++reqSeq;
      const carId = carFilter?.value || "all";
      const rating = ratingFilter?.value || "all";
      const sort = sortSelect?.value || "newest";
      const search = (searchInput?.value || "").trim();

      grid.innerHTML = `
        <div class="loading-state" role="status" aria-live="polite">
          <span class="spinner" aria-hidden="true"></span>
          <p>Loading customer reviews...</p>
        </div>
      `;

      try {
        const { reviews, summary } = await api.getReviews({
          carId,
          rating,
          sort,
          search,
          status: "Approved",
        });

        if (seq !== reqSeq) return;

        if (avgScoreEl) {
          avgScoreEl.innerHTML = `${summary.totalReviews > 0 ? summary.averageRating.toFixed(1) : "—"}<span> / 5</span>`;
        }
        if (avgStarsEl) {
          const roundedAvg = Math.round(Number(summary.averageRating) || 0);
          avgStarsEl.innerHTML = [1, 2, 3, 4, 5]
            .map(
              (n) =>
                `<span class="lm-star ${n <= roundedAvg ? "lm-star--filled" : ""}">${starSvg(n <= roundedAvg)}</span>`
            )
            .join("");
          avgStarsEl.setAttribute(
            "aria-label",
            `${Number(summary.averageRating || 0).toFixed(1)} out of 5 stars`
          );
        }
        if (totalCountEl) totalCountEl.textContent = String(summary.totalReviews || 0);
        if (verifiedCountEl) verifiedCountEl.textContent = String(summary.verifiedCount || 0);
        if (resultCount) resultCount.textContent = String(reviews.length);

        if (barsEl) {
          barsEl.innerHTML = buildRatingBarsMarkup(summary, rating, true);
          barsEl.querySelectorAll("[data-filter-rating]").forEach((btn) => {
            btn.addEventListener("click", () => {
              const target = btn.dataset.filterRating;
              if (ratingFilter) {
                ratingFilter.value = ratingFilter.value === target ? "all" : target;
              }
              fetchReviews();
            });
          });
        }

        if (reviews.length === 0) {
          grid.innerHTML = `
            <div class="empty-state">
              <h3 class="heading-md">No Reviews Match Your Filter</h3>
              <p class="lead">Try clearing your filters or be the first to share your experience for this vehicle.</p>
              <a href="#writeReviewSection" class="btn btn--gold">Write a Review</a>
            </div>
          `;
          return;
        }

        grid.innerHTML = reviews.map((review) => buildReviewCardMarkup(review, api)).join("");
        wireHelpfulButtons(grid, api);
        wireLightboxImages(grid);
      } catch (error) {
        if (seq !== reqSeq) return;
        grid.innerHTML = `
          <div class="error-state" role="alert">
            <h3 class="heading-md">Unable to Load Reviews</h3>
            <p class="lead">${api.escapeHtml(error.message)}</p>
            <button type="button" class="btn btn--gold" id="retryReviewsBtn">Try Again</button>
          </div>
        `;
        document.getElementById("retryReviewsBtn")?.addEventListener("click", fetchReviews);
      }
    }

    searchInput?.addEventListener("input", () => {
      window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(fetchReviews, 250);
    });
    carFilter?.addEventListener("change", fetchReviews);
    ratingFilter?.addEventListener("change", fetchReviews);
    sortSelect?.addEventListener("change", fetchReviews);
    filterForm.addEventListener("submit", (e) => {
      e.preventDefault();
      fetchReviews();
    });
    filterForm.addEventListener("reset", () => {
      window.setTimeout(() => {
        if (carFilter) carFilter.value = "all";
        if (ratingFilter) ratingFilter.value = "all";
        if (sortSelect) sortSelect.value = "newest";
        fetchReviews();
      }, 0);
    });

    reviewCarSelect?.addEventListener("change", updatePreview);
    reviewImagePreset?.addEventListener("change", () => {
      if (reviewImagePreset.value && reviewCarImageUrl) {
        reviewCarImageUrl.value = "";
      }
      updatePreview();
    });
    reviewCarImageUrl?.addEventListener("input", updatePreview);

    reviewForm?.addEventListener("reset", () => {
      window.setTimeout(() => {
        picker.setValue(5);
        updatePreview();
      }, 0);
    });

    reviewForm?.addEventListener("submit", async (event) => {
      event.preventDefault();

      const carId = reviewCarSelect?.value || "";
      const customerName = (document.getElementById("reviewName")?.value || "").trim();
      const customerEmail = (document.getElementById("reviewEmail")?.value || "").trim();
      const rating = Number(reviewRatingValue?.value || 5);
      const dealership = (reviewDealership?.value || "").trim();
      const carImage =
        (reviewCarImageUrl?.value || "").trim() || (reviewImagePreset?.value || "").trim();
      const title = (document.getElementById("reviewTitle")?.value || "").trim();
      const comment = (document.getElementById("reviewComment")?.value || "").trim();

      if (!carId) {
        showAlert(reviewFormAlert, "Please select a vehicle to review.", "error");
        reviewCarSelect?.focus();
        return;
      }
      if (customerName.length < 2) {
        showAlert(reviewFormAlert, "Please enter your name (at least 2 characters).", "error");
        return;
      }
      if (title.length < 3) {
        showAlert(reviewFormAlert, "Please add a review headline (at least 3 characters).", "error");
        return;
      }
      if (comment.length < 10) {
        showAlert(reviewFormAlert, "Please share at least 10 characters in your review.", "error");
        return;
      }

      if (reviewSubmitBtn) reviewSubmitBtn.disabled = true;
      showAlert(reviewFormAlert, "Publishing your review...", "loading");

      try {
        await api.createReview({
          carId,
          customerName,
          customerEmail,
          rating,
          dealership,
          carImage,
          title,
          comment,
        });

        showAlert(
          reviewFormAlert,
          "Thank you! Your customer review and car photo have been published.",
          "success"
        );
        reviewForm.reset();
        picker.setValue(5);
        updatePreview();
        await fetchReviews();
        document.getElementById("reviewsCatalogSection")?.scrollIntoView({ behavior: "smooth" });
      } catch (error) {
        showAlert(reviewFormAlert, error.message, "error");
      } finally {
        if (reviewSubmitBtn) reviewSubmitBtn.disabled = false;
      }
    });

    await loadCarsDropdown();
    await fetchReviews();
  }

  /* ------------------------------------------------------------------------
     2. Homepage Reviews Showcase (index.html)
     ------------------------------------------------------------------------ */
  async function initHomeReviews(api) {
    const grid = document.getElementById("homeReviewsGrid");
    if (!grid) return;

    const avgBadge = document.getElementById("homeReviewsAvg");

    try {
      const { reviews, summary } = await api.getReviews({
        status: "Approved",
        sort: "helpful",
      });

      if (avgBadge && summary.totalReviews > 0) {
        avgBadge.innerHTML = `${renderStars(summary.averageRating)} <span><strong>${summary.averageRating.toFixed(1)}</strong> / 5 from ${summary.totalReviews} reviews</span>`;
      }

      if (reviews.length === 0) {
        grid.innerHTML = `
          <div class="empty-state" style="background: var(--bg-charcoal); border-color: rgba(255,255,255,0.12); color: var(--text-light);">
            <h3 class="heading-md">Be the First to Share Your Story</h3>
            <p class="lead">Rate your favorite Luxury Motors vehicle and share showroom impressions.</p>
            <a href="reviews.html#writeReviewSection" class="btn btn--gold">Write a Review</a>
          </div>
        `;
        return;
      }

      grid.innerHTML = reviews
        .slice(0, 3)
        .map((review) => buildReviewCardMarkup(review, api))
        .join("");

      wireHelpfulButtons(grid, api);
      wireLightboxImages(grid);
    } catch (_err) {
      grid.innerHTML = `
        <p class="text-muted" style="grid-column: 1 / -1; text-align: center;">
          Customer reviews will appear here once the backend server is running.
        </p>
      `;
    }
  }

  /* ------------------------------------------------------------------------
     3. Car Details Embedded Reviews Section (car-details.html)
     ------------------------------------------------------------------------ */
  async function initCarDetailsReviews(api) {
    const section = document.getElementById("carReviewsSection");
    if (!section) return;

    const summaryEl = document.getElementById("carReviewSummary");
    const grid = document.getElementById("carReviewsGrid");
    const form = document.getElementById("carReviewForm");
    const alertEl = document.getElementById("carReviewAlert");
    const ratingInput = document.getElementById("carReviewRatingValue");
    const submitBtn = document.getElementById("carReviewSubmitBtn");
    const carThumb = document.getElementById("carReviewThumb");
    const carLabelEl = document.getElementById("carReviewCarLabel");
    const allReviewsLink = document.getElementById("carAllReviewsLink");

    const picker = initStarPicker(
      document.getElementById("carReviewStarPicker"),
      ratingInput,
      5
    );

    const params = new URLSearchParams(window.location.search);
    let currentCar = null;

    try {
      const requestedId = params.get("id");
      if (requestedId) {
        currentCar = await api.getCarById(requestedId);
      } else {
        const cars = await api.getCars();
        currentCar = cars[0] || null;
      }
    } catch (_err) {
      section.hidden = true;
      return;
    }

    if (!currentCar) {
      section.hidden = true;
      return;
    }

    const fullName = `${currentCar.year} ${currentCar.brand} ${currentCar.model}`;
    if (carThumb) {
      carThumb.src = safeImageUrl(currentCar.image);
      carThumb.alt = fullName;
    }
    if (carLabelEl) carLabelEl.textContent = fullName;
    if (allReviewsLink) {
      allReviewsLink.href = `reviews.html?carId=${encodeURIComponent(currentCar.id)}`;
    }

    async function loadVehicleReviews() {
      if (!grid) return;
      grid.innerHTML = `
        <div class="loading-state" role="status" aria-live="polite">
          <span class="spinner" aria-hidden="true"></span>
          <p>Loading reviews for ${api.escapeHtml(currentCar.model)}...</p>
        </div>
      `;

      try {
        const { reviews, summary } = await api.getReviews({
          carId: currentCar.id,
          status: "Approved",
          sort: "newest",
        });

        if (summaryEl) {
          summaryEl.innerHTML = `
            <div class="review-summary__score">
              <span class="eyebrow" style="margin-bottom: 0.25rem;">Vehicle Rating</span>
              <div class="review-summary__number">${summary.totalReviews > 0 ? summary.averageRating.toFixed(1) : "—"}<span> / 5</span></div>
              ${renderStars(summary.averageRating, "lm-stars--lg")}
              <p class="review-summary__meta"><strong>${summary.totalReviews}</strong> review${summary.totalReviews === 1 ? "" : "s"} for this model</p>
            </div>
            <div class="rating-bars">
              ${buildRatingBarsMarkup(summary, "all", false)}
            </div>
          `;
        }

        if (reviews.length === 0) {
          grid.innerHTML = `
            <div class="empty-state">
              <h3 class="heading-md">No Reviews Yet</h3>
              <p class="lead">Be the first client to rate the ${api.escapeHtml(currentCar.brand)} ${api.escapeHtml(currentCar.model)} below.</p>
            </div>
          `;
          return;
        }

        grid.innerHTML = reviews.map((review) => buildReviewCardMarkup(review, api)).join("");
        wireHelpfulButtons(grid, api);
        wireLightboxImages(grid);
      } catch (error) {
        grid.innerHTML = `
          <div class="error-state" role="alert">
            <p class="lead">${api.escapeHtml(error.message)}</p>
          </div>
        `;
      }
    }

    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const customerName = (document.getElementById("carReviewName")?.value || "").trim();
      const customerEmail = (document.getElementById("carReviewEmail")?.value || "").trim();
      const rating = Number(ratingInput?.value || 5);
      const title = (document.getElementById("carReviewTitle")?.value || "").trim();
      const comment = (document.getElementById("carReviewComment")?.value || "").trim();

      if (customerName.length < 2) {
        showAlert(alertEl, "Please enter your name (at least 2 characters).", "error");
        return;
      }
      if (title.length < 3) {
        showAlert(alertEl, "Please provide a short review headline.", "error");
        return;
      }
      if (comment.length < 10) {
        showAlert(alertEl, "Please write at least 10 characters in your review.", "error");
        return;
      }

      if (submitBtn) submitBtn.disabled = true;
      showAlert(alertEl, "Submitting your review...", "loading");

      try {
        await api.createReview({
          carId: currentCar.id,
          customerName,
          customerEmail,
          rating,
          title,
          comment,
          dealership: currentCar.location || "",
          carImage: currentCar.image || "images/hero-car.jpg",
        });

        showAlert(alertEl, "Thank you! Your review has been published.", "success");
        form.reset();
        picker.setValue(5);
        await loadVehicleReviews();
      } catch (error) {
        showAlert(alertEl, error.message, "error");
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });

    await loadVehicleReviews();
  }

  /* ------------------------------------------------------------------------
     4. Subtle Rating Badges on Car Cards (index.html & cars.html)
     ------------------------------------------------------------------------ */
  async function initCarCardRatings(api) {
    const grids = [
      document.getElementById("featuredCarsGrid"),
      document.getElementById("carsGrid"),
    ].filter(Boolean);

    if (grids.length === 0) return;

    let byCar = {};
    try {
      const stats = await api.getReviewStats();
      byCar = stats?.byCar || {};
    } catch (_err) {
      return;
    }

    if (Object.keys(byCar).length === 0) return;

    function decorateCards(grid) {
      grid.querySelectorAll(".car-card").forEach((card) => {
        if (card.querySelector(".car-card__rating")) return;
        const link = card.querySelector('a[href*="car-details.html?id="]');
        if (!link) return;
        const match = link.getAttribute("href").match(/[?&]id=([^&]+)/);
        if (!match) return;
        const carId = decodeURIComponent(match[1]);
        const stat = byCar[carId];
        if (!stat || !stat.reviewCount) return;

        const titleEl = card.querySelector(".car-card__title");
        if (!titleEl) return;

        const badge = document.createElement("div");
        badge.className = "car-card__rating";
        badge.innerHTML = `${renderStars(stat.averageRating, "lm-stars--sm")}<strong>${stat.averageRating.toFixed(1)}</strong><span>(${stat.reviewCount})</span>`;
        titleEl.insertAdjacentElement("afterend", badge);
      });
    }

    grids.forEach((grid) => {
      decorateCards(grid);
      const observer = new MutationObserver(() => decorateCards(grid));
      observer.observe(grid, { childList: true });
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    const api = window.LuxuryMotorsAPI;
    if (!api) return;

    initReviewsPage(api);
    initHomeReviews(api);
    initCarDetailsReviews(api);
    initCarCardRatings(api);
  });
})();
