import React, { useEffect, useState, useCallback } from 'react';
import {
  SafeAreaView,
  FlatList,
  Text,
  TouchableOpacity,
  View,
  StyleSheet,
  ActivityIndicator,
  Platform,
  TextInput,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Header from '../../../components/Header';
import COLORS, { FONT_FAMILY_EXTRABOLD, FONT_FAMILY_MEDIUM, FONT_FAMILY_SEMIBOLD } from '../../../utils/constant';
import { SvgXml } from 'react-native-svg';
import { SVG_ICON } from '../../../assets/Svg/svgIcon';
import { riderService } from '../../../services/riderService';
import { Order } from '../../../types';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../../navigations/types';
import moment from 'moment';

type RiderOrderHistoryScreenProps = NativeStackScreenProps<RootStackParamList, 'RiderOrderHistory'>;

const STATUS_FILTERS = [
  { id: 'all', label: 'All Status' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
];

const RiderOrderHistoryScreen: React.FC<RiderOrderHistoryScreenProps> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const [orders, setOrders] = useState<Order[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const fetchHistory = useCallback(async (pageNum = 1, isRefresh = false) => {
    try {
      if (pageNum === 1) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }

      const params = {
        page: pageNum,
        limit: 10,
        status: statusFilter,
        search: searchQuery.trim(),
      };

      const res = await riderService.getOrderHistory(params);
      const list = res.data || [];

      if (pageNum === 1 || isRefresh) {
        setOrders(list);
      } else {
        setOrders(prev => [...prev, ...list]);
      }

      setTotalCount(res.total || list.length);
      setHasMore(pageNum < (res.pages || 1));
      setPage(pageNum);
    } catch (err) {
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, [searchQuery, statusFilter]);

  useEffect(() => {
    fetchHistory(1, true);
  }, [fetchHistory]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchHistory(1, true);
  }, [fetchHistory]);

  const handleLoadMore = useCallback(() => {
    if (!loading && !loadingMore && hasMore) {
      fetchHistory(page + 1);
    }
  }, [loading, loadingMore, hasMore, fetchHistory, page]);

  const renderOrderItem = useCallback(({ item }: { item: Order }) => {
    const customer = typeof item.userId === 'object' ? item.userId : null;
    const provider = typeof item.providerId === 'object' ? item.providerId : null;

    const formattedDate = item.createdAt ? moment(item.createdAt).format('DD/MM/YYYY · hh:mm A') : 'N/A';

    const isCompleted = ['completed', 'delivered'].includes((item.status || '').toLowerCase());
    const isCancelled = ['cancelled', 'rejected'].includes((item.status || '').toLowerCase());

    return (
      <TouchableOpacity
        style={styles.orderCard}
        activeOpacity={0.7}
        onPress={() => navigation.navigate('OrderDetails', { orderId: item._id, initialOrder: item })}
      >
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.orderCode}>{item.orderId || `#${item._id?.slice(-8).toUpperCase()}`}</Text>
            <Text style={styles.orderDate}>{formattedDate}</Text>
          </View>

          <View
            style={[
              styles.statusBadge,
              { backgroundColor: isCompleted ? '#DCFCE7' : isCancelled ? '#FEE2E2' : '#FEF3C7' },
            ]}
          >
            <Text
              style={[
                styles.statusText,
                { color: isCompleted ? '#166534' : isCancelled ? '#991B1B' : '#92400E' },
              ]}
            >
              {(item.status || 'PENDING').toUpperCase()}
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.partiesRow}>
          <View style={styles.partyBox}>
            <Text style={styles.partyLabel}>Customer</Text>
            <Text style={styles.partyName}>{customer?.name || 'Customer'}</Text>
            <Text style={styles.partySub}>{customer?.mobile || 'No contact'}</Text>
          </View>

          <View style={styles.partyBox}>
            <Text style={styles.partyLabel}>Dhobi</Text>
            <Text style={styles.partyName}>{provider?.name || 'Service Provider'}</Text>
            <Text style={styles.partySub} numberOfLines={1}>{provider?.address || provider?.serviceAreas || 'Indore'}</Text>
          </View>
        </View>

        <View style={styles.cardFooter}>
          <Text style={styles.amountLabel}>Total Amount: <Text style={styles.amountVal}>₹{item.amount}</Text></Text>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.PURPLE_600 }}>View Details</Text>
            <SvgXml xml={SVG_ICON.arrow_Right(COLORS.PURPLE_600)} width={14} height={14} style={{ marginLeft: 2 }} />
          </View>
        </View>
      </TouchableOpacity>
    );
  }, [navigation]);

  return (
    <SafeAreaView style={[styles.container, { paddingTop: Math.max(insets.top, Platform.OS === 'ios' ? 44 : 20) }]}>
      <Header title="Order History" subtitle={`Total: ${totalCount} orders`} isLeftIcon onLeftPress={() => navigation.goBack()} />

      <View style={styles.filterSection}>
        <View style={styles.searchBar}>
          <SvgXml xml={SVG_ICON.Search_Icon(COLORS.GRAY_400)} width={18} height={18} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by order ID or name..."
            placeholderTextColor={COLORS.GRAY_400}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <SvgXml xml={SVG_ICON.Cancel_Icon(COLORS.GRAY_500)} width={16} height={16} />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.statusChipsRow}>
          {STATUS_FILTERS.map(sf => {
            const isSel = statusFilter === sf.id;
            return (
              <TouchableOpacity
                key={sf.id}
                style={[styles.filterChip, isSel && styles.filterChipActive]}
                onPress={() => setStatusFilter(sf.id)}
                activeOpacity={0.7}
              >
                <Text style={[styles.filterChipText, isSel && styles.filterChipTextActive]}>{sf.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {loading && !refreshing ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={COLORS.PURPLE_600} />
          <Text style={styles.loadingText}>Fetching history...</Text>
        </View>
      ) : orders.length === 0 ? (
        <View style={styles.centerContainer}>
          <SvgXml xml={SVG_ICON.Orders_Icon(COLORS.GRAY_300)} width={64} height={64} />
          <Text style={styles.emptyText}>No order history found</Text>
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={item => item._id}
          renderItem={renderOrderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.5}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.PURPLE_600]} />}
          ListFooterComponent={
            loadingMore ? (
              <View style={{ paddingVertical: 15, alignItems: 'center' }}>
                <ActivityIndicator size="small" color={COLORS.PURPLE_600} />
              </View>
            ) : null
          }
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  filterSection: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    backgroundColor: COLORS.WHITE,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    fontFamily: FONT_FAMILY_MEDIUM,
    color: COLORS.BLACK,
    marginLeft: 8,
  },
  statusChipsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterChipActive: {
    backgroundColor: COLORS.PURPLE_600,
    borderColor: COLORS.PURPLE_600,
  },
  filterChipText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    color: '#475569',
  },
  filterChipTextActive: {
    color: COLORS.WHITE,
  },
  listContent: {
    padding: 16,
    paddingBottom: 40,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    color: COLORS.GRAY_500,
    fontFamily: FONT_FAMILY_MEDIUM,
  },
  emptyText: {
    marginTop: 10,
    fontSize: 14,
    color: COLORS.GRAY_500,
    fontFamily: FONT_FAMILY_SEMIBOLD,
  },
  orderCard: {
    backgroundColor: COLORS.WHITE,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  orderCode: {
    fontSize: 15,
    fontFamily: FONT_FAMILY_EXTRABOLD,
    color: COLORS.BLACK,
  },
  orderDate: {
    fontSize: 11,
    color: COLORS.GRAY_500,
    fontFamily: FONT_FAMILY_MEDIUM,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY_SEMIBOLD,
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 12,
  },
  partiesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  partyBox: {
    flex: 1,
  },
  partyLabel: {
    fontSize: 10,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    color: COLORS.GRAY_400,
    textTransform: 'uppercase',
  },
  partyName: {
    fontSize: 13,
    fontFamily: FONT_FAMILY_EXTRABOLD,
    color: COLORS.BLACK,
    marginTop: 2,
  },
  partySub: {
    fontSize: 11,
    color: COLORS.GRAY_500,
    fontFamily: FONT_FAMILY_MEDIUM,
    marginTop: 1,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F8FAFC',
  },
  amountLabel: {
    fontSize: 12,
    color: COLORS.GRAY_600,
    fontFamily: FONT_FAMILY_MEDIUM,
  },
  amountVal: {
    fontFamily: FONT_FAMILY_EXTRABOLD,
    color: COLORS.PURPLE_700,
  },
});

export default RiderOrderHistoryScreen;

