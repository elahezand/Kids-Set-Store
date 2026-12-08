import Newsletter from "@/model/newsletter";

const subscribe = async (email: string) => {
  const exists = await Newsletter.findOne({ email });

  if (exists) {
    return {
      success: false as const,
      status: 409,
      message: "Email already subscribed",
    };
  }

  const newsletter = await Newsletter.create({ email });

  return {
    success: true as const,
    data: newsletter,
  };
};

const subscribeService = {
  subscribe,
};

export default subscribeService;
