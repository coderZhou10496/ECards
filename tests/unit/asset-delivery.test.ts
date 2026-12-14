import { describe, expect, it } from "vitest";
import { decideAssetDelivery } from "@/lib/asset-delivery";

describe("decideAssetDelivery", () => {
  it("OSS 驱动且素材 bucket 与当前一致时直读", () => {
    expect(
      decideAssetDelivery({
        driverSupportsSignedUrl: true,
        assetBucket: "shiyu-prod",
        currentBucket: "shiyu-prod",
      }),
    ).toBe("direct");
  });

  it("本地驱动没有签名能力，只能代理", () => {
    expect(
      decideAssetDelivery({
        driverSupportsSignedUrl: false,
        assetBucket: "local",
        currentBucket: "local",
      }),
    ).toBe("proxy");
  });

  it("素材仍留在本地、驱动已切 OSS 时退回代理（走本地兜底读取）", () => {
    expect(
      decideAssetDelivery({
        driverSupportsSignedUrl: true,
        assetBucket: "local",
        currentBucket: "shiyu-prod",
      }),
    ).toBe("proxy");
  });

  it("素材属于其他 bucket 时不做直读，避免签名地址取不到对象", () => {
    expect(
      decideAssetDelivery({
        driverSupportsSignedUrl: true,
        assetBucket: "old-bucket",
        currentBucket: "shiyu-prod",
      }),
    ).toBe("proxy");
  });

  it("bucket 为空时保守退回代理", () => {
    expect(
      decideAssetDelivery({
        driverSupportsSignedUrl: true,
        assetBucket: "",
        currentBucket: "shiyu-prod",
      }),
    ).toBe("proxy");
  });
});
