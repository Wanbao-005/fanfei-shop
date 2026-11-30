package cn.lili.event.impl;

import cn.lili.modules.goods.entity.dos.GoodsSku;
import cn.lili.modules.promotion.entity.dos.PromotionGoods;
import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class StockSnapshotTest {
    @Test
    void promotionSnapshotRequiresCompleteValuesBeforeUpdates() {
        PromotionGoods first = new PromotionGoods();
        PromotionGoods second = new PromotionGoods();
        first.setQuantity(7);
        first.setNum(2);
        List<PromotionGoods> goods = List.of(first, second);
        assertThrows(IllegalStateException.class,
                () -> StockUpdateExecute.applyPromotionSnapshot(goods, Arrays.asList("3", null), 1));
        assertEquals(7, first.getQuantity());
        assertEquals(2, first.getNum());
        StockUpdateExecute.applyPromotionSnapshot(goods, List.of("3", "0"), 1);
        assertEquals(3, first.getQuantity());
        assertEquals(3, first.getNum());
        assertEquals(0, second.getQuantity());
    }

    @Test
    void acceptsCompleteNonnegativeStockIncludingZero() {
        GoodsSku first = new GoodsSku();
        GoodsSku second = new GoodsSku();
        StockUpdateExecute.applyStockSnapshot(List.of(first, second), List.of("3", "0"));
        assertEquals(3, first.getQuantity());
        assertEquals(0, second.getQuantity());
    }

    @Test
    void rejectsIncompleteOrInvalidStockBeforeChangingAnySku() {
        GoodsSku first = new GoodsSku();
        GoodsSku second = new GoodsSku();
        first.setQuantity(7);
        List<GoodsSku> skus = List.of(first, second);
        for (List<?> stocks : Arrays.asList(null, List.of("3"), Arrays.asList("3", null),
                List.of("3", "bad"), List.of("3", "-1"), List.of("3", "2147483648"))) {
            assertThrows(IllegalStateException.class, () -> StockUpdateExecute.applyStockSnapshot(skus, stocks));
            assertEquals(7, first.getQuantity());
            assertNull(second.getQuantity());
        }
    }
}
