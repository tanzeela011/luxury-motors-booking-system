/* ==========================================================================
   LUXURY MOTORS — Admin Dashboard Review Moderation Module (Additive)
   Keeps admin-dashboard.js untouched while adding moderation controls:
   Approve / Hide / Delete reviews and inspect attached car images.
   ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
  const api = window.LuxuryMotorsAPI;
  const container = document.getElementById("adminReviewsContainer");
  if (!api || !container) return;

  const countEl = document.getElementById("adminReviewsCount");
  const pendingBadge = document.getElementById("sidebarPendingReviewsBadge");
  const searchInput = document.getElementById("adminReviewSearchInput");
  const ratingFilter = document.getElementById("adminReviewRatingFilter");
  const statusTabs = Array.from(document.querySelectorAll("[data-admin-review-status]"));

  let statusFilter = "all";
  let debounceTimer = null;

  function starText(rating) {
    const r = Math.min(5, Math.max(0, Math.round(Number(rating) || 0)));
    return `${"★".repeat(r)}${"☆".repeat(5 - r)}`;
  }

  function statusClass(status) {
    if (status === "Approved") return "status-badge--approved";
    if (status === "Pending") return "status-badge--pending";
    return "status-badge--cancelled";
  }

  function safeImage(raw, fallback = "images/hero-car.jpg") {
    const val = String(raw || "").trim();
    return /^(https?:\/\/|images\/)/i.test(val) ? val : fallback;
  }

  async function loadAdminReviews() {
    const esc = api.escapeHtml;
    const search = (searchInput?.value || "").trim();
    const rating = ratingFilter?.value || "all";

    try {
      const { reviews, summary } = await api.getReviews({
        status: statusFilter,
        rating,
        search,
        sort: "newest",
      });

      if (countEl) countEl.textContent = String(reviews.length);
      if (pendingBadge) {
        const pendingCount = Number(summary?.statusCounts?.pending || 0);
        pendingBadge.textContent = String(pendingCount);
        pendingBadge.hidden = pendingCount === 0;
      }

      if (reviews.length === 0) {
        container.innerHTML = `
          <div class="state-box">
            <p>No customer reviews match the current filter.</p>
          </div>
        `;
        return;
      }

      container.innerHTML = `
        <div class="table-wrap">
          <table class="data-table admin-reviews-table">
            <thead>
              <tr>
                <th class="col-review-vehicle">Vehicle &amp; Photo</th>
                <th class="col-review-customer">Customer</th>
                <th class="col-review-content">Rating &amp; Review</th>
                <th class="col-review-status">Status</th>
                <th class="col-review-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${reviews
                .map((r) => {
                  const car = r.car && typeof r.car === "object" ? r.car : null;
                  const carLabel = car ? `${car.year || ""} ${car.brand} ${car.model}`.trim() : "Vehicle";
                  const img = safeImage(r.displayImage || r.carImage || car?.image);
                  const dateLabel = r.createdAt
                    ? new Date(r.createdAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })
                    : "—";

                  return `
                    <tr>
                      <td>
                        <div class="dash-review-cell">
                          <img src="${esc(img)}" alt="${esc(carLabel)}" class="dash-review-thumb" />
                          <div class="admin-review-vehicle-info">
                            <strong class="admin-review-vehicle-name">${esc(carLabel)}</strong>
                            <span class="table-subtext">${esc(r.dealership || car?.location || "Luxury Motors")}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div class="admin-review-customer">
                          <strong>${esc(r.customerName)}</strong>
                          <span class="table-subtext admin-review-customer__email">${esc(r.customerEmail || "No email provided")}</span>
                          ${r.verifiedPurchase ? `<span class="status-badge status-badge--completed admin-review-customer__badge">Verified</span>` : ""}
                        </div>
                      </td>
                      <td>
                        <div class="admin-review-content">
                          <div class="admin-review-rating-row">
                            <span class="admin-review-stars">${starText(r.rating)}</span>
                            <span class="table-subtext">${r.rating}/5 &middot; ${esc(dateLabel)}</span>
                          </div>
                          <div class="admin-review-title">${esc(r.title)}</div>
                          <p class="table-subtext admin-review-comment">${esc(r.comment)}</p>
                        </div>
                      </td>
                      <td>
                        <div class="admin-review-status">
                          <span class="status-badge ${statusClass(r.status)}">${esc(r.status)}</span>
                          <span class="table-subtext">${r.helpfulCount || 0} helpful</span>
                        </div>
                      </td>
                      <td>
                        <div class="admin-review-actions">
                          ${
                            r.status !== "Approved"
                              ? `<button type="button" class="btn btn--gold btn--sm" data-review-action="Approved" data-review-id="${esc(r.id)}">Approve</button>`
                              : ""
                          }
                          ${
                            r.status !== "Hidden"
                              ? `<button type="button" class="btn btn--outline-navy btn--sm" data-review-action="Hidden" data-review-id="${esc(r.id)}">Hide</button>`
                              : ""
                          }
                          <button type="button" class="btn btn--danger btn--sm" data-review-delete="${esc(r.id)}">Delete</button>
                        </div>
                      </td>
                    </tr>
                  `;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      `;

      container.querySelectorAll("[data-review-action]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const id = btn.dataset.reviewId;
          const nextStatus = btn.dataset.reviewAction;
          btn.disabled = true;
          try {
            await api.updateReviewStatus(id, nextStatus);
            await loadAdminReviews();
          } catch (err) {
            alert(err.message);
            btn.disabled = false;
          }
        });
      });

      container.querySelectorAll("[data-review-delete]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const id = btn.dataset.reviewDelete;
          if (!window.confirm("Permanently delete this customer review?")) return;
          btn.disabled = true;
          try {
            await api.deleteReview(id);
            await loadAdminReviews();
          } catch (err) {
            alert(err.message);
            btn.disabled = false;
          }
        });
      });
    } catch (error) {
      container.innerHTML = `<div class="state-box"><p>${esc(error.message)}</p></div>`;
    }
  }

  statusTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      statusFilter = tab.dataset.adminReviewStatus || "all";
      statusTabs.forEach((t) => {
        const active = t === tab;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-selected", String(active));
      });
      loadAdminReviews();
    });
  });

  searchInput?.addEventListener("input", () => {
    window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(loadAdminReviews, 250);
  });

  ratingFilter?.addEventListener("change", loadAdminReviews);
  document.getElementById("refreshAllBtn")?.addEventListener("click", loadAdminReviews);

  loadAdminReviews();
});
