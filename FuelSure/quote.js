"use strict";

// Use the same rounding and validation in the gallery and the portfolio dialog.
function setupFuelQuote(form) {
  const output = form.querySelector("output");
  const inputs = Array.from(form.querySelectorAll("input"));

  function update() {
    if (!form.checkValidity()) {
      output.textContent = "Check the quantities and prices.";
      return;
    }
    const [litres, price, discount] = inputs.map(input => Math.round(input.valueAsNumber * 100));
    const cents = Math.round(litres * price / 100) - discount;
    output.textContent = cents < 0
      ? "Discount exceeds the subtotal."
      : "Total  R" + (cents / 100).toFixed(2);
  }

  form.addEventListener("input", update);
  form.addEventListener("reset", () => setTimeout(update, 0));
  form.addEventListener("submit", event => event.preventDefault());
  update();
}

document.querySelectorAll("#quote .fuel-form").forEach(setupFuelQuote);
