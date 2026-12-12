import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { AutoLocaleText } from "./AutoLocaleText";
import { I18nProvider } from "./I18nProvider";

function Harness() {
  const [label, setLabel] = useState("Continue");

  return (
    <I18nProvider>
      <AutoLocaleText>
        <button type="button" onClick={() => setLabel("Sign in")}>
          {label}
        </button>
      </AutoLocaleText>
    </I18nProvider>
  );
}

describe("AutoLocaleText", () => {
  beforeEach(() => {
    window.localStorage.setItem("langfuse_locale", "zh-CN");
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it("translates rendered text and follows later React updates", async () => {
    render(<Harness />);

    const button = await screen.findByRole("button", { name: "继续" });

    fireEvent.click(button);

    await waitFor(() => expect(button).toHaveTextContent("登录"));
  });
});
