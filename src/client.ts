const canvas = document.querySelector<HTMLCanvasElement>("#expense-chart");
const dialog = document.querySelector<HTMLDialogElement>("#category-detail");
const buttons = [...document.querySelectorAll<HTMLButtonElement>(".legend-button")];

if (canvas && dialog && buttons.length) setupChart(canvas, dialog, buttons);

const category = document.querySelector<HTMLSelectElement>("#categoryId");
const categoryNameField = document.querySelector<HTMLElement>("#category-name-field");
const categoryName = document.querySelector<HTMLInputElement>("#categoryName");
const description = document.querySelector<HTMLInputElement>("#description");

if (category && categoryNameField && categoryName && description) {
  const syncCategory = () => {
    const custom = category.value === category.dataset.otherCategory;
    categoryNameField.hidden = !custom;
    categoryName.disabled = !custom;
    categoryName.required = custom;
    description.placeholder = category.selectedOptions[0]?.dataset.descriptionExample ?? description.dataset.defaultExample ?? "";
  };
  category.addEventListener("change", syncCategory);
  syncCategory();
}

function setupChart(canvas: HTMLCanvasElement, dialog: HTMLDialogElement, buttons: HTMLButtonElement[]) {
  const context = canvas.getContext("2d");
  const title = dialog.querySelector("#category-detail-title");
  const period = dialog.querySelector(".dialog-period");
  const amount = dialog.querySelector(".dialog-amount");
  const share = dialog.querySelector(".dialog-share");
  if (!context || !title || !period || !amount || !share) return;

  const fullCircle = 2 * Math.PI;
  const center = canvas.width / 2;
  const radius = center - 3;
  let start = 0;
  let returnFocus: HTMLButtonElement | undefined;
  const sectors = buttons.map((button, index) => {
    const end = index === buttons.length - 1 ? fullCircle : start + Number(button.dataset.share) * fullCircle;
    const slice = { button, start, end };
    start = end;
    return slice;
  });

  for (const sector of sectors) {
    context.beginPath();
    context.moveTo(center, center);
    context.arc(center, center, radius, sector.start - Math.PI / 2, sector.end - Math.PI / 2);
    context.closePath();
    context.fillStyle = sector.button.dataset.color ?? "#254c3c";
    context.fill();
    context.strokeStyle = "#fff";
    context.lineWidth = 2;
    context.stroke();
  }

  function open(button: HTMLButtonElement) {
    if (!title || !period || !amount || !share) return;
    returnFocus = button;
    title.textContent = button.querySelector(".category-name")?.textContent ?? "";
    period.textContent = canvas.dataset.period ?? "";
    amount.textContent = button.querySelector(".category-amount")?.textContent ?? "";
    share.textContent = `${button.querySelector(".category-share")?.textContent ?? ""} dari total ${canvas.dataset.total ?? ""}`;
    dialog.showModal();
  }

  for (const button of buttons) button.addEventListener("click", () => open(button));

  canvas.addEventListener("click", (event) => {
    const bounds = canvas.getBoundingClientRect();
    const x = (event.clientX - bounds.left) * canvas.width / bounds.width - center;
    const y = (event.clientY - bounds.top) * canvas.height / bounds.height - center;
    if (Math.hypot(x, y) > radius) return;
    const angle = (Math.atan2(x, -y) + fullCircle) % fullCircle;
    const sector = sectors.find(({ start, end }) => angle >= start && angle < end);
    if (sector) open(sector.button);
  });
  dialog.addEventListener("close", () => returnFocus?.focus());
}
