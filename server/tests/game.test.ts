import { describe, expect, it } from "vitest";
import type { WordPair } from "@wodi/shared";
import { assignRoles, evaluateWinner, makeRoomCode, sanitizeName, tallyVotes } from "../src/game.js";

const pair: WordPair = {
  id: "test",
  category: "测试",
  civilian: "可乐",
  undercover: "雪碧"
};

describe("sanitizeName", () => {
  it("trims, collapses whitespace and limits code points", () => {
    expect(sanitizeName("  小  明 ")).toBe("小 明");
    expect(sanitizeName("一二三四五六七八九十十一")).toBe("一二三四五六七八九十");
    expect(sanitizeName("   ")).toBeNull();
    expect(sanitizeName(42)).toBeNull();
  });
});

describe("makeRoomCode", () => {
  it("returns a four digit code not in use", () => {
    const taken = new Set(["1000", "1001", "1002"]);
    const code = makeRoomCode(taken, () => 0);
    expect(code).toMatch(/^\d{4}$/);
    expect(taken.has(code)).toBe(false);
  });
});

describe("assignRoles", () => {
  it("assigns exactly the requested number of undercovers and correct words", () => {
    const ids = ["a", "b", "c", "d", "e", "f"];
    const roles = assignRoles(ids, 2, pair);
    expect(roles).toHaveLength(ids.length);
    expect(roles.filter((role) => role.isUndercover)).toHaveLength(2);
    for (const role of roles) {
      expect(role.word).toBe(role.isUndercover ? pair.undercover : pair.civilian);
    }
  });

  it("never exceeds the player count", () => {
    const roles = assignRoles(["a", "b"], 5, pair);
    expect(roles.filter((role) => role.isUndercover)).toHaveLength(2);
  });
});

describe("tallyVotes", () => {
  const players = [
    { id: "a", name: "阿甲" },
    { id: "b", name: "阿乙" },
    { id: "c", name: "阿丙" }
  ];

  it("eliminates the unique highest vote getter", () => {
    const result = tallyVotes(
      2,
      players,
      new Map([
        ["a", "b"],
        ["b", "b"],
        ["c", "a"]
      ])
    );
    expect(result.tie).toBe(false);
    expect(result.eliminatedId).toBe("b");
    expect(result.eliminatedName).toBe("阿乙");
    expect(result.counts.b).toBe(2);
    expect(result.votes).toHaveLength(3);
  });

  it("reports a tie without eliminating anyone", () => {
    const result = tallyVotes(
      1,
      players,
      new Map([
        ["a", "b"],
        ["b", "a"]
      ])
    );
    expect(result.tie).toBe(true);
    expect(result.eliminatedId).toBeNull();
    expect(result.counts.c).toBe(0);
  });

  it("handles an empty ballot", () => {
    const result = tallyVotes(1, players, new Map());
    expect(result.tie).toBe(true);
    expect(result.eliminatedId).toBeNull();
    expect(result.votes).toHaveLength(0);
  });
});

describe("evaluateWinner", () => {
  it("declares civilians when every undercover is out", () => {
    expect(evaluateWinner([{ isUndercover: false }, { isUndercover: false }])).toBe("civilian");
  });

  it("declares undercovers when they are not outnumbered", () => {
    expect(evaluateWinner([{ isUndercover: true }, { isUndercover: false }])).toBe("undercover");
    expect(evaluateWinner([{ isUndercover: true }, { isUndercover: true }])).toBe("undercover");
  });

  it("keeps the game going while civilians outnumber undercovers", () => {
    expect(
      evaluateWinner([
        { isUndercover: true },
        { isUndercover: false },
        { isUndercover: false }
      ])
    ).toBeNull();
  });
});
