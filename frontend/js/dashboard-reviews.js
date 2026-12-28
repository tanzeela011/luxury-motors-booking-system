/* ==========================================================================
   LUXURY MOTORS — Customer Dashboard Reviews Module (Additive)
   Keeps dashboard.js untouched while adding full review submission & browsing
   with car images inside the Customer Portal's Reviews & Ratings tab.
   ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
  const api = window.LuxuryMotorsAPI;
  const listEl = document.getElementById("dashReviewsList");
  const form = document.getElementById("dashReviewForm");
  if (!api || !listEl || !form) return;

  const carSelect = document.getElementById("dashReviewCar");
  const nameInput = document.getElementById("dashReviewName");
  const emailInput = document.getElementById("dashReviewEmail");
  const imageInput = document.getElementById("dashReviewImage");
  const titleInput = document.getElementById("dashReviewTitle");
  const commentInput = document.getElementById("dashReviewComment");
  const ratingInput = document.getElementById("dashReviewRating");
  const pickerEl = document.getElementById("dashReviewStarPicker");
  const previewImg = document.getElementById("dashReviewPreview");
  const previewLabel = document.getElementById("dashReviewPreviewLabel");
  const alertEl = document.getElementById("dashReviewAlert");
  const submitBtn = document.getElementById("dashReviewSubmitBtn");
  const summaryText = document.getElementById("dashReviewsSummaryText");

  let cars = [];
  let currentRating = 5;

  function starSvg(filled) {
    return filled
      ? `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 22 12 18.56 5.82 22 7 14.14l-5-4.87 6.91-1.01L12 2z"/></svg>`
      : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 22 12 18.56 5.82 22 7 14.14l-5-4.87 6.91-1.01L12 2z"/></svg>`;
  }

  function renderStars(rating) {
    const rounded = Math.round(Number(rating) || 0);
    return `<span class="lm-stars lm-stars--sm">${[1, 2, 3, 4, 5]
      .map((n) => `<span class="lm-star ${n <= rounded ? "lm-star--filled" : ""}">${starSvg(n <= rounded)}</span>`)
      .join("")}</span>`;
  }

  function paintPicker(val) {
    if (!pickerEl) return;
    pickerEl.querySelectorAll(".star-picker__btn").forEach((btn) => {
      const n = Number(btn.dataset.rating);
      btn.classList.toggle("is-active", n <= val);
      btn.setAttribute("aria-checked", String(n === val));
    });
  }

  if (pickerEl && ratingInput) {
    pickerEl.innerHTML = [1, 2, 3, 4, 5]
      .map(
        (n) =>
          `<button type="button" class="star-picker__btn" data-rating="${n}" role="radio" aria-label="${n} stars">${starSvg(true)}</button>`
      )
      .join("");
    pickerEl.querySelectorAll(".star-picker__btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        currentRating = Number(btn.dataset.rating);
        ratingInput.value = String(currentRating);
        paintPicker(currentRating);
      });
    });
    paintPicker(currentRating);
  }

  function showAlert(msg, type = "info") {
    if (!alertEl) return;
    alertEl.className = `banner banner--${type}`;
    alertEl.textContent = msg;
    alertEl.hidden = false;
  }

  function safeImage(raw, fallback = "images/hero-car.jpg") {
    const val = String(raw || "").trim();
    return /^(https?:\/\/|images\/)/i.test(val) ? val : fallback;
  }

  function updatePreview() {
    const selected = cars.find((c) => String(c.id) === String(carSelect?.value));
    const custom = (imageInput?.value || "").trim();
    if (previewImg) {
      previewImg.src = safeImage(custom || selected?.image);
    }
    if (previewLabel) {
      previewLabel.textContent = selected
        ? `${selected.year} ${selected.brand} ${selected.model}`
        : "Selected car photo preview";
    }
  }

  async function initData() {
    const [carsRes, profileRes] = await Promise.allSettled([
      api.getCars(),
      api.getCustomerProfile(),
    ]);

    if (carsRes.status === "fulfilled") {
      cars = carsRes.value || [];
      if (carSelect) {
        carSelect.innerHTML =
          `<option value="">Choose a vehicle...</option>` +
          cars
            .map(
              (c) =>
                `<option value="${api.escapeHtml(c.id)}">${api.escapeHtml(c.year)} ${api.escapeHtml(c.brand)} ${api.escapeHtml(c.model)}</option>`
            )
            .join("");
      }
    }

    if (profileRes.status === "fulfilled" && profileRes.value) {
      if (nameInput && !nameInput.value) nameInput.value = profileRes.value.fullName || "";
      if (emailInput && !emailInput.value) emailInput.value = profileRes.value.email || "";
    }

    updatePreview();
    await loadReviews();
  }

  async function loadReviews() {
    const esc = api.escapeHtml;
    try {
      const { reviews, summary } = await api.getReviews({ status: "Approved", sort: "newest" });
      if (summaryText) {
        summaryText.textContent =
          summary.totalReviews > 0
            ? `${summary.averageRating.toFixed(1)} / 5 average from ${summary.totalReviews} customer review${summary.totalReviews === 1 ? "" : "s"}`
            : "No reviews yet — be the first to share one!";
      }

      if (reviews.length === 0) {
        listEl.innerHTML = `<div class="state-box" style="grid-column: 1 / -1;"><p>No reviews published yet.</p></div>`;
        return;
      }

      listEl.innerHTML = reviews
        .map((r) => {
          const car = r.car && typeof r.car === "object" ? r.car : null;
          const carLabel = car ? `${car.year || ""} ${car.brand} ${car.model}`.trim() : "Luxury Motors";
          const img = safeImage(r.displayImage || r.carImage || car?.image);
          return `
            <article class="dash-review-card">
              <div class="dash-review-card__media">
                <img src="${esc(img)}" alt="${esc(carLabel)}" loading="lazy" />
                <span class="dash-review-card__badge">${esc(carLabel)}</span>
              </div>
              <div class="dash-review-card__body">
                <div class="dash-review-card__top">
                  ${renderStars(r.rating)}
                  ${r.verifiedPurchase ? `<span class="status-badge status-badge--completed">Verified</span>` : ""}
                </div>
                <h4 class="dash-review-card__title">${esc(r.title)}</h4>
                <p class="dash-review-card__text">${esc(r.comment)}</p>
                <div class="dash-review-card__meta">
                  <span><strong>${esc(r.customerName)}</strong> &middot; ${esc(r.dealership || car?.location || "Luxury Motors")}</span>
                  <span>${r.helpfulCount || 0} helpful</span>
                </div>
              </div>
            </article>
          `;
        })
        .join("");
    } catch (error) {
      listEl.innerHTML = `<div class="state-box" style="grid-column: 1 / -1;"><p>${esc(error.message)}</p></div>`;
    }
  }

  carSelect?.addEventListener("change", updatePreview);
  imageInput?.addEventListener("input", updatePreview);
  form.addEventListener("reset", () => {
    window.setTimeout(() => {
      currentRating = 5;
      if (ratingInput) ratingInput.value = "5";
      paintPicker(5);
      updatePreview();
    }, 0);
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const carId = carSelect?.value || "";
    const customerName = (nameInput?.value || "").trim();
    const customerEmail = (emailInput?.value || "").trim();
    const carImage = (imageInput?.value || "").trim();
    const title = (titleInput?.value || "").trim();
    const comment = (commentInput?.value || "").trim();
    const rating = Number(ratingInput?.value || 5);

    if (!carId) return showAlert("Please select a vehicle.", "error");
    if (customerName.length < 2) return showAlert("Please enter your name.", "error");
    if (title.length < 3) return showAlert("Please enter a review headline.", "error");
    if (comment.length < 10) return showAlert("Please write at least 10 characters.", "error");

    if (submitBtn) submitBtn.disabled = true;
    try {
      await api.createReview({ carId, customerName, customerEmail, rating, carImage, title, comment });
      showAlert("Thank you! Your review has been published.", "success");
      if (titleInput) titleInput.value = "";
      if (commentInput) commentInput.value = "";
      if (imageInput) imageInput.value = "";
      currentRating = 5;
      if (ratingInput) ratingInput.value = "5";
      paintPicker(5);
      updatePreview();
      await loadReviews();
    } catch (error) {
      showAlert(error.message, "error");
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  document.getElementById("refreshAllBtn")?.addEventListener("click", loadReviews);
  initData();
});
