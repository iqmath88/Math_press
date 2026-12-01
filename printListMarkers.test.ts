// @vitest-environment jsdom
import { expect, it } from "vitest";
import { materializePrintListMarkers, printListLabel } from "./printListMarkers";

it("formats supported numerical, alphabetical and bullet markers", () => {
  expect(printListLabel("arabic-indic", 102)).toBe("١٠٢.");
  expect(printListLabel("decimal", 102)).toBe("102.");
  expect(printListLabel("mathpress-arabic-letters", 29)).toBe("أأ.");
  expect(printListLabel("upper-alpha", 27)).toBe("AA.");
  expect(printListLabel("disc", 1)).toBe("•");
});

it("places nested RTL and LTR markers in opposite gutters and skips continued items", () => {
  document.body.innerHTML = `
    <div id="source"><ol start="7">
      <li class="educational-continuation" style="direction:rtl;list-style-type:none"><p>تابع</p></li>
      <li style="direction:rtl;list-style-type:decimal"><p>الحل</p>
        <ol start="3"><li style="direction:ltr;list-style-type:lower-alpha"><p>Substep</p></li></ol>
      </li>
      <li value="10" style="direction:rtl;list-style-type:arabic-indic"><p>النتيجة</p></li>
    </ol></div>`;
  const source = document.querySelector<HTMLElement>("#source")!;
  const copy = source.cloneNode(true) as HTMLElement;
  document.body.append(copy);
  materializePrintListMarkers(copy);

  const markers = [...copy.querySelectorAll<HTMLElement>(".print-list-marker")];
  expect(markers.map(marker => marker.textContent)).toEqual(["8.", "c.", "١٠."]);
  expect(markers.map(marker => [Boolean(marker.style.left), Boolean(marker.style.right)]))
    .toEqual([[true, false], [false, true], [true, false]]);
  expect(copy.querySelector(".educational-continuation > .print-list-marker")).toBeNull();
  expect(source.querySelector(".print-list-marker")).toBeNull();
});
