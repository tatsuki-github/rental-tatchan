import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { TatchanAvatar } from "./TatchanAvatar.tsx";

afterEach(cleanup);

describe("TatchanAvatar", () => {
  it("renders the character avatar image with shift border color", () => {
    const { container } = render(
      <TatchanAvatar roleId="whyly-tutor" size="md" />,
    );
    const img = container.querySelector("img");
    expect(img).not.toBeNull();
    expect(img?.getAttribute("src")).toBe("/tatchan-avatar.png");
    expect(img?.getAttribute("alt")).toBe("");
    expect(container.firstElementChild?.className).toContain("border-sky-700");
  });

  it("falls back to the text badge when the image fails to load", () => {
    const { container } = render(
      <TatchanAvatar roleId="running-coach" size="sm" />,
    );
    const img = container.querySelector("img");
    expect(img).not.toBeNull();
    if (img) {
      fireEvent.error(img);
    }

    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toBe("た");
    expect(container.firstElementChild?.className).toContain("bg-emerald-700");
  });
});
