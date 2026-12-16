import { describe, expect, it } from "vitest";
import { parseSafe } from "./safe";

describe("parseSafe", () => {
  it("reads a single code", () => {
    expect(parseSafe("保险箱密码：8046。是否出现取决于游戏内的条件。地图位置仅供参考。")).toMatchObject({
      status: "code",
      codes: ["8046"],
      label: "8046",
    });
    expect(parseSafe("配置的代码：1982年。其余说明").codes).toEqual(["1982"]);
  });

  it("reads candidate lists", () => {
    const r = parseSafe("可能的代码：6749 / 8256 / 1561 / 1264 / 2935。这个列表可能不完整。");
    expect(r.status).toBe("candidates");
    expect(r.codes).toHaveLength(5);
    expect(r.label).toBe("可能的密码");
  });

  it("recognises the no-code statuses", () => {
    expect(parseSafe("此版本未设置密码，其他开启条件可能取决于游戏状态。")).toMatchObject({ status: "none", label: "未设置密码" });
    expect(parseSafe("密码由游戏设定。此保险箱有密码引用，")).toMatchObject({ status: "game", label: "密码由游戏设定" });
    expect(parseSafe("该安全装置没有相关的代码参考。")).toMatchObject({ status: "unknown", label: "无密码信息" });
  });
});
