import { createRouter, createWebHistory } from "vue-router";
import HomeView from "@/views/HomeView.vue";
import EntryView from "@/views/online/EntryView.vue";
import RoomView from "@/views/online/RoomView.vue";

const router = createRouter({
  // 与 Vite base 保持一致：本地开发为 "/"，子路径部署时为 "/wodi/"
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: "/",
      name: "home",
      component: HomeView
    },
    {
      path: "/offline",
      name: "offline-entry",
      component: EntryView,
      props: { mode: "offline" }
    },
    {
      path: "/offline/room/:code",
      name: "offline-room",
      component: RoomView
    },
    {
      path: "/online",
      name: "online-entry",
      component: EntryView,
      props: { mode: "online" }
    },
    {
      path: "/online/room/:code",
      name: "online-room",
      component: RoomView
    },
    {
      path: "/:pathMatch(.*)*",
      redirect: "/"
    }
  ],
  scrollBehavior(_to, _from, savedPosition) {
    return savedPosition ?? { top: 0 };
  }
});

export default router;
